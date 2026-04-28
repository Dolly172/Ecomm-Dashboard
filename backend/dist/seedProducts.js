"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedProducts = seedProducts;
const Product_1 = require("./models/Product");
const defaultProducts = [
    {
        name: "Wireless Headphones",
        description: "Over-ear Bluetooth headphones with noise cancellation.",
        category: "Electronics",
        price: 129.99,
        imageUrl: "https://picsum.photos/seed/headphones/400/240",
        stock: 20
    },
    {
        name: "Ergonomic Chair",
        description: "Comfort-first office chair with lumbar support.",
        category: "Furniture",
        price: 249,
        imageUrl: "https://picsum.photos/seed/chair/400/240",
        stock: 12
    },
    {
        name: "Smart Watch",
        description: "Fitness tracking and notifications in a sleek design.",
        category: "Electronics",
        price: 199.99,
        imageUrl: "https://picsum.photos/seed/watch/400/240",
        stock: 30
    },
    {
        name: "Coffee Maker",
        description: "Programmable coffee maker for fresh brews every morning.",
        category: "Home",
        price: 89.5,
        imageUrl: "https://picsum.photos/seed/coffee/400/240",
        stock: 18
    },
    {
        name: "Yoga Mat",
        description: "Non-slip yoga mat with extra cushioning.",
        category: "Fitness",
        price: 35,
        imageUrl: "https://picsum.photos/seed/yoga/400/240",
        stock: 50
    },
    {
        name: "Desk Lamp",
        description: "Adjustable LED desk lamp with touch controls.",
        category: "Home",
        price: 42.75,
        imageUrl: "https://picsum.photos/seed/lamp/400/240",
        stock: 25
    }
];
async function seedProducts() {
    const existingCount = await Product_1.ProductModel.estimatedDocumentCount();
    if (existingCount === 0) {
        await Product_1.ProductModel.insertMany(defaultProducts);
    }
}
