"use client";

import { useState } from "react";
import { HeartIcon } from "../icons";
import { useWishlist, type WishlistItem } from "./wishlist-context";

/** Heart toggle for a product. Saved state is only known after mount, so it starts outlined. */
export function WishlistButton({ item, className = "" }: { item: WishlistItem; className?: string }) {
  const { has, toggle, ready } = useWishlist();
  const [pop, setPop] = useState(0);
  const saved = ready && has(item.productId);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${item.name} from wishlist` : `Save ${item.name} to wishlist`}
      title={saved ? "Saved to wishlist" : "Save to wishlist"}
      onClick={(e) => {
        e.preventDefault();
        toggle(item);
        setPop((n) => n + 1);
      }}
      className={`group/heart relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-white/5 hover:text-gold ${saved ? "text-gold" : ""} ${className}`}
    >
      <span key={pop} className={pop ? "bst-heart" : ""}>
        <HeartIcon filled={saved} />
      </span>
    </button>
  );
}
