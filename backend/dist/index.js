"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const mongoose_1 = __importStar(require("mongoose"));
const zod_1 = require("zod");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const Product_1 = require("./models/Product");
const Cart_1 = require("./models/Cart");
const Order_1 = require("./models/Order");
const User_1 = require("./models/User");
const auth_1 = require("./auth");
const seedProducts_1 = require("./seedProducts");
const app = (0, express_1.default)();
app.use((0, cors_1.default)());
app.use(express_1.default.json());
const checkoutSchema = zod_1.z.object({
    name: zod_1.z.string().min(2),
    email: zod_1.z.email(),
    address: zod_1.z.string().min(10),
    paymentMethod: zod_1.z.enum(["mock_card", "mock_upi"]),
    items: zod_1.z.array(zod_1.z.object({ productId: zod_1.z.string(), quantity: zod_1.z.number().int().min(1) })).min(1)
});
const cartSchema = zod_1.z.object({
    sessionId: zod_1.z.string().min(1),
    productId: zod_1.z.string(),
    quantity: zod_1.z.number().int().min(1).optional(),
    action: zod_1.z.enum(["add", "update", "remove"])
});
const registerSchema = zod_1.z.object({
    name: zod_1.z.string().min(2),
    email: zod_1.z.email(),
    password: zod_1.z.string().min(6)
});
const loginSchema = zod_1.z.object({
    email: zod_1.z.email(),
    password: zod_1.z.string().min(6)
});
const paymentSchema = zod_1.z.object({
    amount: zod_1.z.number().positive(),
    paymentMethod: zod_1.z.enum(["mock_card", "mock_upi"])
});
async function simulateMockPayment(amount, paymentMethod) {
    const success = Math.random() > 0.1;
    const paymentReference = `mock_${paymentMethod}_${Date.now()}`;
    return {
        amount,
        paymentMethod,
        paymentReference,
        paymentStatus: success ? "paid" : "failed"
    };
}
app.post("/auth/register", async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid register payload", issues: parsed.error.issues });
    }
    const { name, email, password } = parsed.data;
    const existingUser = await User_1.UserModel.findOne({ email });
    if (existingUser) {
        return res.status(409).json({ message: "Email already in use" });
    }
    const passwordHash = await bcryptjs_1.default.hash(password, 10);
    const user = await User_1.UserModel.create({ name, email, passwordHash });
    const token = (0, auth_1.createToken)({ userId: user.id, email: user.email });
    return res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email } });
});
app.post("/auth/login", async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid login payload", issues: parsed.error.issues });
    }
    const { email, password } = parsed.data;
    const user = await User_1.UserModel.findOne({ email });
    if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
    }
    const validPassword = await bcryptjs_1.default.compare(password, user.passwordHash);
    if (!validPassword) {
        return res.status(401).json({ message: "Invalid credentials" });
    }
    const token = (0, auth_1.createToken)({ userId: user.id, email: user.email });
    return res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
});
app.get("/products", async (req, res) => {
    const page = Math.max(Number(req.query.page ?? 1), 1);
    const limit = Math.min(Math.max(Number(req.query.limit ?? 6), 1), 50);
    const search = String(req.query.search ?? "").trim();
    const category = String(req.query.category ?? "").trim();
    const filter = {};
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
        Product_1.ProductModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
        Product_1.ProductModel.countDocuments(filter)
    ]);
    const categories = await Product_1.ProductModel.distinct("category");
    res.json({
        items,
        pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
        categories
    });
});
app.post("/cart", async (req, res) => {
    const parsed = cartSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid cart payload", issues: parsed.error.issues });
    }
    const { sessionId, productId, quantity, action } = parsed.data;
    const cart = (await Cart_1.CartModel.findOne({ sessionId })) ?? new Cart_1.CartModel({ sessionId, items: [] });
    const existingItem = cart.items.find((item) => item.productId.toString() === productId);
    if (action === "add") {
        if (existingItem) {
            existingItem.quantity += quantity ?? 1;
        }
        else {
            cart.items.push({ productId: new mongoose_1.Types.ObjectId(productId), quantity: quantity ?? 1 });
        }
    }
    if (action === "update" && existingItem && quantity) {
        existingItem.quantity = quantity;
    }
    if (action === "remove") {
        const index = cart.items.findIndex((item) => item.productId.toString() === productId);
        if (index >= 0) {
            cart.items.splice(index, 1);
        }
    }
    await cart.save();
    const populated = await cart.populate("items.productId");
    return res.json({ message: "Cart updated", cart: populated });
});
app.post("/payment/mock", auth_1.authMiddleware, async (req, res) => {
    const parsed = paymentSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid payment payload", issues: parsed.error.issues });
    }
    const payment = await simulateMockPayment(parsed.data.amount, parsed.data.paymentMethod);
    return res.json(payment);
});
app.post("/checkout", auth_1.authMiddleware, async (req, res) => {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid checkout payload", issues: parsed.error.issues });
    }
    const { name, email, address, paymentMethod, items } = parsed.data;
    const productIds = items.map((item) => item.productId);
    const products = await Product_1.ProductModel.find({ _id: { $in: productIds } });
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
    const order = await Order_1.OrderModel.create({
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
app.get("/orders", auth_1.authMiddleware, async (req, res) => {
    const orders = await Order_1.OrderModel.find({ userId: req.user?.userId }).sort({ createdAt: -1 }).lean();
    return res.json({ orders });
});
const PORT = Number(process.env.PORT ?? 4000);
const MONGO_URI = process.env.MONGO_URI ?? "mongodb://127.0.0.1:27017/ecom-assignment";
async function bootstrap() {
    await mongoose_1.default.connect(MONGO_URI);
    await (0, seedProducts_1.seedProducts)();
    app.listen(PORT, () => {
        console.log(`Backend running on http://localhost:${PORT}`);
    });
}
bootstrap().catch((error) => {
    console.error("Failed to start backend:", error);
    process.exit(1);
});
