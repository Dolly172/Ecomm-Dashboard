export interface Product {
  _id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  imageUrl: string;
  stock: number;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CartItem {
  productId: Product | string;
  quantity: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}
