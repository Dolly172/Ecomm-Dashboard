import { useState, type FormEvent } from "react";

interface Props {
  onSubmit: (values: {
    name: string;
    email: string;
    address: string;
    paymentMethod: "mock_card" | "mock_upi";
  }) => Promise<void>;
  disabled: boolean;
  paymentMethod: "mock_card" | "mock_upi";
  onPaymentMethodChange: (method: "mock_card" | "mock_upi") => void;
}

export function CheckoutForm({ onSubmit, disabled, paymentMethod, onPaymentMethodChange }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim().length < 2) return setError("Name should be at least 2 characters.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Please enter a valid email.");
    if (address.trim().length < 10) return setError("Address should be at least 10 characters.");

    setError("");
    await onSubmit({ name: name.trim(), email: email.trim(), address: address.trim(), paymentMethod });
    setName("");
    setEmail("");
    setAddress("");
  }

  return (
    <form className="checkout-form" onSubmit={handleSubmit} style={{ width: "100%" }}>
      <h3>Checkout</h3>

      <div style={{ display: "flex", gap: "12px" }}>
        <input
          style={{ flex: 1 }}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full name"
        />
        <input
          style={{ flex: 1 }}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
        />
      </div>

      <textarea value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address" />

      <div className="payment-row">
        <label htmlFor="paymentMethod">Payment Method</label>
        <select
          id="paymentMethod"
          value={paymentMethod}
          onChange={(event) => onPaymentMethodChange(event.target.value as "mock_card" | "mock_upi")}
        >
          <option value="mock_card">Mock Card</option>
          <option value="mock_upi">Mock UPI</option>
        </select>
      </div>

      {error && <p className="error">{error}</p>}

      <button type="submit" disabled={disabled}>
        Place Order
      </button>
    </form>
  );
}