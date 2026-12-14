import type { Metadata } from "next";
import { CartView } from "./cart-view";

export const metadata: Metadata = { title: "Your cart" };

export default function CartPage() {
  return (
    <div className="container-bst pt-8 pb-12">
      <h1 className="mb-6 font-display text-4xl font-bold md:text-5xl">Your cart</h1>
      <CartView />
    </div>
  );
}
