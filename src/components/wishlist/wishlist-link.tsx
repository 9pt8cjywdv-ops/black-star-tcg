"use client";

import Link from "next/link";
import { HeartIcon } from "../icons";
import { useWishlist } from "./wishlist-context";

export function WishlistLink() {
  const { count, ready } = useWishlist();
  return (
    <Link
      href="/wishlist"
      aria-label={ready && count ? `Wishlist, ${count} saved` : "Wishlist"}
      className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-panel/80 text-text transition hover:border-gold/60 hover:text-gold"
    >
      <HeartIcon size={20} />
      {ready && count > 0 && (
        <span key={count} className="bst-pop absolute -top-1.5 -right-1.5 flex h-[19px] min-w-[19px] items-center justify-center rounded-full bg-text px-1 text-[11px] font-bold text-ink [text-shadow:none]">
          {count}
        </span>
      )}
    </Link>
  );
}
