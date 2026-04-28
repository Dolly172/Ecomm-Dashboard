import { Schema, model, Types, InferSchemaType } from "mongoose";

const cartItemSchema = new Schema(
  {
    productId: { type: Types.ObjectId, ref: "Product", required: true },
    quantity: { type: Number, required: true, min: 1 }
  },
  { _id: false }
);

const cartSchema = new Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    items: { type: [cartItemSchema], default: [] }
  },
  { timestamps: true }
);

export type Cart = InferSchemaType<typeof cartSchema>;
export const CartModel = model<Cart>("Cart", cartSchema);
