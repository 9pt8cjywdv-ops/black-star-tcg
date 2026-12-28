"use client";

import { useState } from "react";
import { useShopOpen } from "@/lib/use-shop-open";
import { BagIcon } from "../icons";
import { useCart, type CartItem } from "./cart-context";

/** Small add-to-cart button for product cards. Hidden until the shop opens, and for sold-out stock. */
export function QuickAdd({ product }: { product: Omit<CartItem, "quantity"> }) {
  const { add } = useCart();
  const open = useShopOpen();
  const [added, setAdded] = useState(false);
  if (!open || product.maxQuantity < 1) return null;
  return (
    <button
      type="button"
      aria-label={added ? `${product.name} added to cart` : `Add ${product.name} to cart`}
      title="Add to cart"
      onClick={() => {
        add(product, 1);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 2000);
      }}
      className={`btn h-12 w-12 shrink-0 border px-0 ${added ? "border-green bg-green/15 text-green" : "border-line-hi bg-panel text-text hover:border-gold hover:text-gold"}`}
    >
      {added ? <span aria-hidden="true">✓</span> : <BagIcon />}
      <span className="sr-only" aria-live="polite">{added ? "Added to cart" : ""}</span>
    </button>
  );
}
