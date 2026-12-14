import type { Metadata } from "next";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <div className="container-bst pt-8 pb-12">
      <h1 className="mb-6 font-display text-4xl font-bold md:text-5xl">Checkout</h1>
      <CheckoutForm />
    </div>
  );
}
