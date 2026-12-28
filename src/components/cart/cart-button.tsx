"use client";

import Link from "next/link";
import { BagIcon } from "../icons";
import { useCart } from "./cart-context";

export function CartButton() {
  const { count, ready } = useCart();
  return (
    <Link
      href="/cart"
      aria-label={ready ? `Cart, ${count} item${count === 1 ? "" : "s"}` : "Cart"}
      className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-panel/80 text-text transition hover:border-gold/60 hover:text-gold"
    >
      <BagIcon />
      {ready && count > 0 && (
        <span key={count} className="bst-pop absolute -top-1.5 -right-1.5 flex h-[19px] min-w-[19px] items-center justify-center rounded-full bg-gold px-1 text-[11px] font-bold text-ink [text-shadow:none]">
          {count}
        </span>
      )}
    </Link>
  );
}
