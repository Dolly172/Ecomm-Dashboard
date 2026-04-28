import type { AuthUser, CartItem, Pagination, Product } from "./types";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export interface ProductResponse {
  items: Product[];
  pagination: Pagination;
  categories: string[];
}

export async function fetchProducts(params: URLSearchParams): Promise<ProductResponse> {
  const response = await fetch(`${API_BASE_URL}/products?${params.toString()}`);
  if (!response.ok) {
    throw new Error("Failed to fetch products");
  }
  return response.json() as Promise<ProductResponse>;
}

export async function updateCart(payload: {
  sessionId: string;
  productId: string;
  quantity?: number;
  action: "add" | "update" | "remove";
}) {
  const response = await fetch(`${API_BASE_URL}/cart`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    throw new Error("Failed to update cart");
  }
  return response.json() as Promise<{ cart: { items: CartItem[] } }>;
}

export async function checkout(payload: {
  name: string;
  email: string;
  address: string;
  paymentMethod: "mock_card" | "mock_upi";
  items: Array<{ productId: string; quantity: number }>;
  token: string;
}) {
  const { token, ...body } = payload;
  const response = await fetch(`${API_BASE_URL}/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    const errorBody = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(errorBody.message ?? "Checkout failed");
  }
  return response.json() as Promise<{ orderId: string; totalAmount: number; paymentReference: string }>;
}

export async function register(payload: { name: string; email: string; password: string }) {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    throw new Error("Registration failed");
  }
  return response.json() as Promise<{ token: string; user: AuthUser }>;
}

export async function login(payload: { email: string; password: string }) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    throw new Error("Login failed");
  }
  return response.json() as Promise<{ token: string; user: AuthUser }>;
}

export interface UserOrder {
  _id: string;
  name: string;
  email: string;
  address: string;
  items: Array<{ name: string; price: number; quantity: number }>;
  totalAmount: number;
  paymentStatus: "pending" | "paid" | "failed";
  paymentReference: string;
  createdAt: string;
}

export async function fetchOrders(token: string) {
  const response = await fetch(`${API_BASE_URL}/orders`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!response.ok) {
    throw new Error("Failed to load orders");
  }
  return response.json() as Promise<{ orders: UserOrder[] }>;
}
