"use client";

import Link from "next/link";
import { useCart } from "./cart-context";

export function CartButton() {
  const { count, ready } = useCart();
  return (
    <Link
      href="/cart"
      aria-label={ready ? `Cart, ${count} item${count === 1 ? "" : "s"}` : "Cart"}
      className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-panel hover:border-muted"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F4F4F7" strokeWidth="2" aria-hidden="true">
        <path d="M5 7h14l-1.5 12h-11z" />
        <path d="M9 7a3 3 0 0 1 6 0" />
      </svg>
      {ready && count > 0 && (
        <span className="absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gold px-1 text-[11px] font-bold text-ink">
          {count}
        </span>
      )}
    </Link>
  );
}
