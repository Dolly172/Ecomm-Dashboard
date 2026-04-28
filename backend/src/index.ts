import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose, { Types } from "mongoose";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { ProductModel } from "./models/Product";
import { CartModel } from "./models/Cart";
import { OrderModel } from "./models/Order";
import { UserModel } from "./models/User";
import { authMiddleware, createToken, type AuthRequest } from "./auth";
import { seedProducts } from "./seedProducts";

const app = express();
app.use(cors());
app.use(express.json());

const checkoutSchema = z.object({
  name: z.string().min(2),
  email: z.email(),
  address: z.string().min(10),
  paymentMethod: z.enum(["mock_card", "mock_upi"]),
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().min(1) })).min(1)
});

const cartSchema = z.object({
  sessionId: z.string().min(1),
  productId: z.string(),
  quantity: z.number().int().min(1).optional(),
  action: z.enum(["add", "update", "remove"])
});

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.email(),
  password: z.string().min(6)
});

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(6)
});

const paymentSchema = z.object({
  amount: z.number().positive(),
  paymentMethod: z.enum(["mock_card", "mock_upi"])
});

async function simulateMockPayment(amount: number, paymentMethod: "mock_card" | "mock_upi") {
  // Always succeed in development (change to Math.random() > 0.1 for 10% failure rate in production)
  const success = true;
  const paymentReference = `mock_${paymentMethod}_${Date.now()}`;
  return {
    amount,
    paymentMethod,
    paymentReference,
    paymentStatus: success ? "paid" : "failed"
  } as const;
}

app.post("/auth/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid register payload", issues: parsed.error.issues });
  }
  const { name, email, password } = parsed.data;
  const existingUser = await UserModel.findOne({ email });
  if (existingUser) {
    return res.status(409).json({ message: "Email already in use" });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await UserModel.create({ name, email, passwordHash });
  const token = createToken({ userId: user.id, email: user.email });

  return res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email } });
});

app.post("/auth/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid login payload", issues: parsed.error.issues });
  }
  const { email, password } = parsed.data;
  const user = await UserModel.findOne({ email });
  if (!user) {
    return res.status(401).json({ message: "Invalid credentials" });
  }
  const validPassword = await bcrypt.compare(password, user.passwordHash);
  if (!validPassword) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const token = createToken({ userId: user.id, email: user.email });
  return res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
});

app.get("/products", async (req, res) => {
  const page = Math.max(Number(req.query.page ?? 1), 1);
  const limit = Math.min(Math.max(Number(req.query.limit ?? 6), 1), 50);
  const search = String(req.query.search ?? "").trim();
  const category = String(req.query.category ?? "").trim();

  const filter: Record<string, unknown> = {};
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } }
    ];
  }
  if (category) {
    filter.category = category;
  }

  const [items, total] = await Promise.all([
    ProductModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    ProductModel.countDocuments(filter)
  ]);

  const categories = await ProductModel.distinct("category");

  res.json({
    items,
    pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    categories
  });
});

app.post("/cart", async (req, res) => {
  console.log("[Cart] Request received:", req.body);
  const parsed = cartSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid cart payload", issues: parsed.error.issues });
  }

  const { sessionId, productId, quantity, action } = parsed.data;
  console.log("[Cart] Processing:", { sessionId, productId, quantity, action });
  
  // Clear any duplicate items for the same productId before processing
  let cart = await CartModel.findOne({ sessionId });
  if (!cart) {
    cart = new CartModel({ sessionId, items: [] });
  } else {
    console.log("[Cart] Before dedup - Items:", cart.items.map((item: any) => ({ 
      productId: item.productId.toString(), 
      quantity: item.quantity 
    })));
    
    // Remove duplicate productId entries, keep only the first one
    const seen = new Set<string>();
    const originalLength = cart.items.length;
    const toRemove: number[] = [];
    cart.items.forEach((item, index) => {
      const idStr = item.productId.toString();
      if (seen.has(idStr)) {
        console.log("[Cart] Removing duplicate:", idStr);
        toRemove.push(index);
      } else {
        seen.add(idStr);
      }
    });
    
    // Remove items in reverse order to maintain correct indices
    for (let i = toRemove.length - 1; i >= 0; i--) {
      cart.items.splice(toRemove[i], 1);
    }
    
    if (cart.items.length < originalLength) {
      console.log("[Cart] Removed", originalLength - cart.items.length, "duplicate(s)");
      await cart.save();
    }
  }
  
  const existingItemIndex = cart.items.findIndex((item) => item.productId.toString() === productId);
  console.log("[Cart] Existing item index:", existingItemIndex);

  if (action === "add") {
    if (existingItemIndex >= 0) {
      cart.items[existingItemIndex].quantity += quantity ?? 1;
      console.log("[Cart] Updated quantity to:", cart.items[existingItemIndex].quantity);
    } else {
      cart.items.push({ productId: new Types.ObjectId(productId), quantity: quantity ?? 1 });
      console.log("[Cart] Added new item");
    }
  }

  if (action === "update" && existingItemIndex >= 0 && quantity) {
    cart.items[existingItemIndex].quantity = quantity;
    console.log("[Cart] Set quantity to:", quantity);
  }

  if (action === "remove" && existingItemIndex >= 0) {
    cart.items.splice(existingItemIndex, 1);
    console.log("[Cart] Removed item");
  }

  await cart.save();
  console.log("[Cart] Cart saved with", cart.items.length, "items");
  const populated = await cart.populate("items.productId");
  return res.json({ message: "Cart updated", cart: populated });
});

app.post("/payment/mock", authMiddleware, async (req, res) => {
  const parsed = paymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid payment payload", issues: parsed.error.issues });
  }
  const payment = await simulateMockPayment(parsed.data.amount, parsed.data.paymentMethod);
  return res.json(payment);
});

app.post("/checkout", authMiddleware, async (req: AuthRequest, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid checkout payload", issues: parsed.error.issues });
  }

  const { name, email, address, paymentMethod, items } = parsed.data;
  const productIds = items.map((item) => item.productId);
  const products = await ProductModel.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((product) => [product.id, product]));

  const orderItems = items.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new Error(`Product ${item.productId} not found`);
    }
    return {
      productId: product._id,
      name: product.name,
      price: product.price,
      quantity: item.quantity
    };
  });

  const totalAmount = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const payment = await simulateMockPayment(totalAmount, paymentMethod);
  if (payment.paymentStatus === "failed") {
    return res.status(402).json({ message: "Payment failed. Please retry." });
  }

  const order = await OrderModel.create({
    userId: req.user?.userId,
    name,
    email,
    address,
    items: orderItems,
    totalAmount,
    paymentStatus: payment.paymentStatus,
    paymentReference: payment.paymentReference
  });

  res.status(201).json({
    message: "Order created successfully",
    orderId: order.id,
    totalAmount,
    paymentReference: payment.paymentReference
  });
});

app.get("/orders", authMiddleware, async (req: AuthRequest, res) => {
  const orders = await OrderModel.find({ userId: req.user?.userId }).sort({ createdAt: -1 }).lean();
  return res.json({ orders });
});

const PORT = Number(process.env.PORT ?? 4000);
const MONGO_URI = process.env.MONGO_URI ?? "mongodb://127.0.0.1:27017/ecom-assignment";

async function bootstrap() {
  await mongoose.connect(MONGO_URI);
  await seedProducts();
  app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((error) => {
  console.error("Failed to start backend:", error);
  process.exit(1);
});
