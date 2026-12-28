import type { Metadata } from "next";
import { WishlistView } from "./wishlist-view";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <div className="container-bst pt-10 pb-16">
      <span className="eyebrow text-gold">Saved for later</span>
      <h1 className="mt-2 mb-2 font-display text-4xl font-bold md:text-5xl">Your wishlist</h1>
      <p className="mb-8 max-w-xl text-soft">
        Tap the heart on any product to keep it here. Your wishlist is saved on this device.
      </p>
      <WishlistView />
    </div>
  );
}
