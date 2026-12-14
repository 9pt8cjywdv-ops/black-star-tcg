"use client";

import { useEffect } from "react";
import { useCart } from "@/components/cart/cart-context";

/** Empties the cart once the order is paid. */
export function ClearCart() {
  const { clear, ready } = useCart();
  useEffect(() => {
    if (ready) clear();
  }, [ready, clear]);
  return null;
}
