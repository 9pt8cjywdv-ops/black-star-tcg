"use client";

import { useState } from "react";
import { SHOP_OPENS_TEXT } from "@/lib/opening";
import { useShopOpen } from "@/lib/use-shop-open";
import { useCart, type CartItem } from "./cart-context";

type Props = { product: Omit<CartItem, "quantity">; withQuantity?: boolean; className?: string };

export function AddToCart({ product, withQuantity = false, className = "" }: Props) {
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const soldOut = product.maxQuantity < 1;
  const open = useShopOpen();

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      <div className="flex flex-wrap items-center gap-3">
        {withQuantity && !soldOut && open && (
          <div className="flex items-center rounded-xl border border-line-hi bg-ink/60">
            <button
              type="button"
              aria-label="Decrease quantity"
              className="h-12 w-12 text-xl"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
            >
              −
            </button>
            <span className="min-w-9 text-center font-semibold" aria-live="polite">
              {qty}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              className="h-12 w-12 text-xl"
              onClick={() => setQty((q) => Math.min(product.maxQuantity, q + 1))}
            >
              +
            </button>
          </div>
        )}
        <button
          type="button"
          disabled={soldOut || !open}
          className={
            !open && !soldOut
              ? `btn ${withQuantity ? "h-12 flex-1 text-base" : "w-full"} border border-gold/40 bg-gold/10 text-gold disabled:opacity-100`
              : `${withQuantity ? "btn-gold h-12 flex-1 text-base" : "btn-light w-full"} ${added ? "!bg-green !text-ink" : ""}`
          }
          onClick={() => {
            add(product, withQuantity ? qty : 1);
            setAdded(true);
            window.setTimeout(() => setAdded(false), 2500);
          }}
        >
          {soldOut ? "Sold out" : !open ? `Available from ${SHOP_OPENS_TEXT}` : added ? "Added to cart ✓" : "Add to cart"}
        </button>
      </div>
    </div>
  );
}
