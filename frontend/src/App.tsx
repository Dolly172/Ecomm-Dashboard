import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { checkout, fetchOrders, fetchProducts, login, register, updateCart, type UserOrder } from "./api";
import type { AuthUser, CartItem, Pagination, Product } from "./types";

const ProductGrid = lazy(() => import("./components/ProductGrid").then((module) => ({ default: module.ProductGrid })));
const CheckoutForm = lazy(() =>
  import("./components/CheckoutForm").then((module) => ({ default: module.CheckoutForm }))
);

const SESSION_ID = "guest-session";
const TOKEN_COOKIE = "ecom_token";
const USER_EMAIL_COOKIE = "ecom_user_email";

const initialPagination: Pagination = { page: 1, limit: 6, total: 0, totalPages: 1 };

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [pagination, setPagination] = useState<Pagination>(initialPagination);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [appStatus, setAppStatus] = useState("");
  const [authError, setAuthError] = useState("");
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string>(() => getCookie(TOKEN_COOKIE));
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"mock_card" | "mock_upi">("mock_card");
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [lastOrderId, setLastOrderId] = useState("");
  const [lastPaymentRef, setLastPaymentRef] = useState("");
  const [orders, setOrders] = useState<UserOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [addingProductIds, setAddingProductIds] = useState<Set<string>>(new Set());
  const navigate = useNavigate();

  const emailError =
    authMode === "register" && authEmail.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authEmail)
      ? "Enter a valid email address."
      : "";
  const passwordError =
    authMode === "register" && authPassword.length > 0 && !/^(?=.*[A-Z])(?=.*\d).{8,}$/.test(authPassword)
      ? "Min 8 chars, 1 uppercase letter, and 1 number required."
      : "";

  useEffect(() => {
    if (token && !authUser) {
      const email = getCookie(USER_EMAIL_COOKIE);
      if (email) {
        setAuthUser({ id: "cookie-session", name: "User", email });
      }
    }
  }, [token, authUser]);

  useEffect(() => {
    async function loadProducts() {
      const params = new URLSearchParams({ page: page.toString(), limit: "6" });
      if (search) params.set("search", search);
      if (category) params.set("category", category);
      const data = await fetchProducts(params);
      setProducts(data.items);
      setCategories(data.categories);
      setPagination(data.pagination);
    }

    loadProducts().catch((error) => setAppStatus((error as Error).message));
  }, [page, search, category]);

  const cartTotal = useMemo(() => {
    const productById = new Map(products.map((product) => [product._id, product]));
    return cart.reduce((sum, item) => {
      const id = typeof item.productId === "string" ? item.productId : item.productId._id;
      const product = productById.get(id);
      return sum + (product?.price ?? 0) * item.quantity;
    }, 0);
  }, [cart, products]);

  async function syncCart(productId: string, action: "add" | "remove" | "update", quantity?: number) {
    // Use user ID as session ID if logged in, otherwise use guest session
    const currentSessionId = authUser ? authUser.id : SESSION_ID;
    console.log("[Cart] Syncing cart:", { productId, action, quantity, sessionId: currentSessionId });
    const data = await updateCart({ sessionId: currentSessionId, productId, action, quantity });
    console.log("[Cart] Cart response:", data.cart.items);
    setCart(data.cart.items);
  }

  async function handleAddToCart(product: Product) {
    console.log("[Cart] Add to cart clicked for:", product.name, product._id);
    // Use Set for faster lookup and prevent race conditions
    if (addingProductIds.has(product._id)) {
      console.log("[Cart] Already adding this product, ignoring");
      return;
    }

    // Immediately add to set to prevent rapid clicks
    setAddingProductIds((prev) => new Set(prev).add(product._id));
    try {
      await syncCart(product._id, "add", 1);
    } finally {
      setAddingProductIds((prev) => {
        const next = new Set(prev);
        next.delete(product._id);
        return next;
      });
    }
  }

  async function handleCheckout(values: {
    name: string;
    email: string;
    address: string;
    paymentMethod: "mock_card" | "mock_upi";
  }) {
    if (!token) return setAppStatus("Please login before checkout.");
    if (cart.length === 0) return setAppStatus("Add at least one product to cart.");
    const items = cart.map((item) => ({
      productId: typeof item.productId === "string" ? item.productId : item.productId._id,
      quantity: item.quantity
    }));

    try {
      const result = await checkout({ ...values, items, token });
      setLastOrderId(result.orderId);
      setLastPaymentRef(result.paymentReference);
      setShowOrderModal(true);
      setCart([]);
      setAppStatus("");
    } catch (error) {
      setAppStatus((error as Error).message || "Checkout failed.");
    }
  }

  async function handleAuthSubmit() {
    if (!authEmail || !authPassword || (authMode === "register" && !authName.trim())) {
      setAuthError("Please fill all required fields.");
      return;
    }
    if (authMode === "register" && (emailError || passwordError)) {
      setAuthError("Please fix email/password validation errors.");
      return;
    }
    setAuthError("");
    let response;
    try {
      response = await (authMode === "login"
        ? login({ email: authEmail, password: authPassword })
        : register({ name: authName, email: authEmail, password: authPassword }));
    } catch (error) {
      setAuthError((error as Error).message || "Authentication failed.");
      return;
    }

    setAuthUser(response.user);
    setToken(response.token);
    setCookie(TOKEN_COOKIE, response.token, 1);
    setCookie(USER_EMAIL_COOKIE, response.user.email, 1);
    setAppStatus("");
    setAuthError("");
    navigate("/");
  }

  async function handleOpenOrders() {
    if (!token) return;
    setOrdersLoading(true);
    try {
      const data = await fetchOrders(token);
      setOrders(data.orders);
      setAppStatus("");
      navigate("/orders");
    } catch (error) {
      setAppStatus((error as Error).message || "Failed to load orders.");
    } finally {
      setOrdersLoading(false);
    }
  }

  return (
    <>
      <Routes>
        <Route
        path="/auth"
        element={
          <main className="page auth-page">
            <section className="auth-card">
              <h1>Welcome Back</h1>
              <p>Sign in or create your account to continue shopping.</p>
              <div className="segmented">
                <button onClick={() => setAuthMode("login")} className={authMode === "login" ? "active" : ""}>
                  Login
                </button>
                <button onClick={() => setAuthMode("register")} className={authMode === "register" ? "active" : ""}>
                  Register
                </button>
              </div>
              {authMode === "register" && (
                <input placeholder="Full name" value={authName} onChange={(event) => setAuthName(event.target.value)} />
              )}
              <input placeholder="Email address" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} />
              {emailError && <p className="error">{emailError}</p>}
              <input
                type="password"
                placeholder="Password"
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
              />
              {passwordError && <p className="error">{passwordError}</p>}
              <button className="primary-button" onClick={() => void handleAuthSubmit()}>
                {authMode === "login" ? "Login" : "Create Account"}
              </button>
              {authError && <p className="error">{authError}</p>}
            </section>
          </main>
        }
      />
      <Route
        path="/"
        element={
          token ? (
            <main className="page">
              <header className="topbar">
                <div>
                  <h1>Mini E-commerce Dashboard</h1>
                  <p>Browse products and manage your cart in real time.</p>
                </div>
                <div className="topbar-right">
                  <span>{authUser?.email}</span>
                  <button onClick={() => void handleOpenOrders()} disabled={ordersLoading}>
                    {ordersLoading ? "Loading..." : "Orders"}
                  </button>
                  <button
                    onClick={() => {
                      setAuthUser(null);
                      setToken("");
                      setCart([]);
                      setAppStatus("");
                      setAuthError("");
                      setAuthName("");
                      setAuthEmail("");
                      setAuthPassword("");
                      clearCookie(TOKEN_COOKIE);
                      clearCookie(USER_EMAIL_COOKIE);
                      navigate("/auth");
                    }}
                  >
                    Logout
                  </button>
                </div>
              </header>

              <section className="layout">
                <section className="content-panel">
                  <section className="toolbar">
                    <input
                      placeholder="Search products..."
                      value={search}
                      onChange={(event) => {
                        setPage(1);
                        setSearch(event.target.value);
                      }}
                    />
                    <select
                      value={category}
                      onChange={(event) => {
                        setPage(1);
                        setCategory(event.target.value);
                      }}
                    >
                      <option value="">All categories</option>
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </section>

                  <Suspense fallback={<p>Loading products...</p>}>
                    <ProductGrid products={products} onAdd={(product) => void handleAddToCart(product)} addingProductIds={addingProductIds} />
                  </Suspense>

                  <section className="pagination">
                    <button disabled={page <= 1} onClick={() => setPage((prev) => prev - 1)}>
                      Previous
                    </button>
                    <span>
                      Page {pagination.page} of {pagination.totalPages}
                    </span>
                    <button disabled={page >= pagination.totalPages} onClick={() => setPage((prev) => prev + 1)}>
                      Next
                    </button>
                  </section>
                </section>

                <aside className="cart cart-sidebar">
                  <h3>Cart</h3>
                  {cart.length === 0 && <p>No items yet.</p>}
                  {cart.map((item) => {
                    const product = typeof item.productId === "string" ? undefined : item.productId;
                    const id = product?._id ?? String(item.productId);
                    return (
                      <div key={id} className="cart-row">
                        <span>{product?.name ?? "Product"}</span>
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(event) => void syncCart(id, "update", Number(event.target.value))}
                        />
                        <button onClick={() => void syncCart(id, "remove")}>Remove</button>
                      </div>
                    );
                  })}
                  <p className="cart-total">Total: ₹{cartTotal.toFixed(2)}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <button 
                      className="secondary-button" 
                      disabled={cart.length === 0} 
                      onClick={async () => {
                        // Remove all items sequentially to avoid race conditions
                        const itemsToRemove = [...cart];
                        for (const item of itemsToRemove) {
                          const id = typeof item.productId === "string" ? item.productId : item.productId._id;
                          await syncCart(id, "remove");
                        }
                      }}
                    >
                      Clear Cart
                    </button>
                    <button className="primary-button" disabled={cart.length === 0} onClick={() => navigate("/checkout")}>
                      Place Order
                    </button>
                  </div>
                </aside>
              </section>
              {appStatus && <p className="status">{appStatus}</p>}
            </main>
          ) : (
            <Navigate to="/auth" replace />
          )
        }
      />
      <Route
        path="/orders"
        element={
          token ? (
            <main className="page orders-page">
              <header className="checkout-header">
                <h1>My Orders</h1>
                <button onClick={() => navigate("/")}>Back to Home</button>
              </header>
              {orders.length === 0 ? (
                <section className="orders-empty">
                  <p>No orders found yet.</p>
                </section>
              ) : (
                <section className="orders-list">
                  {orders.map((order) => (
                    <article key={order._id} className="order-card">
                      <div className="order-head">
                        <strong>Order #{order._id.slice(-6).toUpperCase()}</strong>
                        <span>{new Date(order.createdAt).toLocaleString()}</span>
                      </div>
                      <p>
                        <strong>Customer:</strong> {order.name} ({order.email})
                      </p>
                      <p>
                        <strong>Address:</strong> {order.address}
                      </p>
                      <p>
                        <strong>Payment:</strong> {order.paymentStatus} | {order.paymentReference}
                      </p>
                      <ul className="order-items">
                        {order.items.map((item, idx) => (
                          <li key={`${order._id}-${idx}`}>
                            {item.name} x {item.quantity} - ₹{(item.price * item.quantity).toFixed(2)}
                          </li>
                        ))}
                      </ul>
                      <p className="cart-total">Total: ₹{order.totalAmount.toFixed(2)}</p>
                    </article>
                  ))}
                </section>
              )}
            </main>
          ) : (
            <Navigate to="/auth" replace />
          )
        }
      />
      <Route
        path="/checkout"
        element={
          token ? (
            <main className="page checkout-page">
              <header className="checkout-header">
                <h1>Checkout</h1>
                <button onClick={() => navigate("/")}>Back to Home</button>
              </header>
              <section className="checkout-shell">
                <div className="checkout-intro">
                  <h2>Complete Your Order</h2>
                  <p>Review your details, choose a payment method, and confirm your purchase.</p>
                </div>
                <Suspense fallback={<p>Loading checkout...</p>}>
                  <CheckoutForm
                    onSubmit={handleCheckout}
                    disabled={cart.length === 0}
                    paymentMethod={paymentMethod}
                    onPaymentMethodChange={setPaymentMethod}
                  />
                </Suspense>
              </section>
              {appStatus && <p className="status">{appStatus}</p>}
            </main>
          ) : (
            <Navigate to="/auth" replace />
          )
        }
      />
        <Route path="*" element={<Navigate to={token ? "/" : "/auth"} replace />} />
      </Routes>
      {showOrderModal && (
        <div className="modal-overlay">
          <div className="modal-card">
            <p className="celebrate">🎉 😊 🛍️</p>
            <h2>Order Placed Successfully!</h2>
            <p>Thank you for shopping with us.</p>
            <p className="modal-meta">
              Order ID: {lastOrderId}
              <br />
              Payment Ref: {lastPaymentRef}
            </p>
            <button
              className="primary-button"
              onClick={() => {
                setShowOrderModal(false);
                navigate("/");
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function setCookie(name: string, value: string, days: number) {
  const expires = new Date(Date.now() + days * 86400000).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

function getCookie(name: string) {
  const prefix = `${name}=`;
  const item = document.cookie.split("; ").find((part) => part.startsWith(prefix));
  return item ? decodeURIComponent(item.slice(prefix.length)) : "";
}

function clearCookie(name: string) {
  document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
}
