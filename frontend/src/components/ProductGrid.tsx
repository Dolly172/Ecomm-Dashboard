import { memo } from "react";
import type { Product } from "../types";

interface Props {
  products: Product[];
  onAdd: (product: Product) => void;
  addingProductIds: Set<string>;
}

function ProductGridComponent({ products, onAdd, addingProductIds }: Props) {
  return (
    <section className="product-grid">
      {products.map((product) => (
        <article key={product._id} className="product-card">
          <img src={product.imageUrl} alt={product.name} loading="lazy" />
          <h4>{product.name}</h4>
          <p>{product.description}</p>
          <div className="row">
            <strong>₹{product.price.toFixed(2)}</strong>
            <button onClick={() => onAdd(product)} disabled={addingProductIds.has(product._id)}>
              {addingProductIds.has(product._id) ? "Adding..." : "Add"}
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}

export const ProductGrid = memo(ProductGridComponent);
