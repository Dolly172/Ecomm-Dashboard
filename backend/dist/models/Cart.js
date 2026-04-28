"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CartModel = void 0;
const mongoose_1 = require("mongoose");
const cartItemSchema = new mongoose_1.Schema({
    productId: { type: mongoose_1.Types.ObjectId, ref: "Product", required: true },
    quantity: { type: Number, required: true, min: 1 }
}, { _id: false });
const cartSchema = new mongoose_1.Schema({
    sessionId: { type: String, required: true, unique: true, index: true },
    items: { type: [cartItemSchema], default: [] }
}, { timestamps: true });
exports.CartModel = (0, mongoose_1.model)("Cart", cartSchema);
