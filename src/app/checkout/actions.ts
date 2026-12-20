"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { getPaymentProvider, PaymentsNotConfiguredError } from "@/lib/payments";
import { shippingCentsFor } from "@/lib/pricing";
import { getStore } from "@/lib/store";
import { StoreError, type ShippingAddress } from "@/lib/types";
import { addressSchema, cartLinesSchema, checkoutSchema, contactSchema, firstIssue } from "@/lib/validation";

/**
 * Shipping is not charged at checkout. Every order ships with The Courier Guy, and the courier
 * cost is quoted and invoiced to the customer after the order is placed. A zero flat fee with a
 * zero threshold makes every order's shipping 0 here and in the database functions.
 */
const rules = () => ({
  freeShippingThresholdCents: 0,
  flatShippingCents: 0,
});

export type QuoteLine = {
  productId: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  unitPriceCents: number;
  quantity: number;
  available: number;
  problem: string | null;
};
export type Quote = {
  lines: QuoteLine[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  freeShippingThresholdCents: number;
  flatShippingCents: number;
};

/** Prices the cart with live prices and stock. The browser's stored prices are never trusted. */
export async function quoteCart(raw: unknown): Promise<{ ok: true; quote: Quote } | { ok: false; error: string }> {
  const parsed = cartLinesSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const products = await getStore().getProductsByIds(parsed.data.map((l) => l.productId));
  const byId = new Map(products.map((p) => [p.id, p]));
  let subtotal = 0;
  const lines: QuoteLine[] = parsed.data.map((l) => {
    const p = byId.get(l.productId);
    if (!p || !p.isActive) {
      return { productId: l.productId, name: "Unavailable item", slug: "", imageUrl: null, unitPriceCents: 0, quantity: l.quantity, available: 0, problem: "No longer available" };
    }
    const problem = p.stock < 1 ? "Sold out" : l.quantity > p.stock ? `Only ${p.stock} left` : null;
    if (!problem) subtotal += p.priceCents * l.quantity;
    return { productId: p.id, name: p.name, slug: p.slug, imageUrl: p.imageUrl, unitPriceCents: p.priceCents, quantity: l.quantity, available: p.stock, problem };
  });
  const r = rules();
  const shipping = subtotal === 0 ? 0 : shippingCentsFor(subtotal, r);
  return {
    ok: true,
    quote: { lines, subtotalCents: subtotal, shippingCents: shipping, totalCents: subtotal + shipping, ...r },
  };
}

const SHIP_ONLY = "All orders ship with The Courier Guy. Please enter a delivery address.";

export type PlaceOrderResult = { ok: true; redirectUrl: string } | { ok: false; error: string };

export async function placeOrder(raw: unknown): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const input = parsed.data;
  if (input.shippingMethod !== "courier") return { ok: false, error: SHIP_ONLY };
  try {
    const provider = getPaymentProvider();
    const user = await getCurrentUser();
    const order = await getStore().createShopOrder(
      {
        userId: user?.id ?? null,
        email: input.email,
        customerName: input.customerName,
        phone: input.phone,
        shippingMethod: input.shippingMethod,
        shippingAddress: input.shippingMethod === "courier" ? (input.shippingAddress as ShippingAddress) : null,
        items: input.items,
      },
      rules(),
    );
    const { redirectUrl } = await provider.startPayment(order);
    return { ok: true, redirectUrl };
  } catch (e) {
    if (e instanceof StoreError || e instanceof PaymentsNotConfiguredError) return { ok: false, error: e.message };
    console.error("placeOrder failed", e);
    return { ok: false, error: "Something went wrong placing your order. Please try again." };
  }
}

/** Auction winners add delivery details before paying. */
export async function saveOrderShipping(orderId: string, _prev: unknown, form: FormData) {
  const user = await getCurrentUser();
  const store = getStore();
  const order = await store.getOrder(orderId);
  if (!order || !user || order.userId !== user.id) return { error: "Order not found" };

  const method = "courier" as const;
  const contact = contactSchema.safeParse({
    email: order.email || user.email,
    customerName: form.get("customerName"),
    phone: form.get("phone"),
  });
  if (!contact.success) return { error: firstIssue(contact.error) };
  let address: ShippingAddress | null = null;
  if (method === "courier") {
    const a = addressSchema.safeParse(Object.fromEntries(["line1", "line2", "suburb", "city", "province", "postalCode"].map((k) => [k, form.get(k) ?? ""])));
    if (!a.success) return { error: firstIssue(a.error) };
    address = a.data;
  }
  try {
    await store.setOrderShipping(orderId, { method, address, phone: contact.data.phone, customerName: contact.data.customerName }, rules());
  } catch (e) {
    if (e instanceof StoreError) return { error: e.message };
    throw e;
  }
  redirect(`/checkout/pay/${orderId}`);
}

/** Test gateway only: marks the order paid. Refuses in production unless explicitly allowed. */
export async function completeTestPayment(orderId: string) {
  if (!config.allowMockPayments) throw new PaymentsNotConfiguredError();
  const store = getStore();
  const order = await store.getOrder(orderId);
  if (!order) throw new StoreError("Order not found");
  if (order.source === "auction") {
    const user = await getCurrentUser();
    if (!user || user.id !== order.userId) throw new StoreError("Order not found");
  }
  if (!order.shippingMethod) redirect(`/checkout/pay/${orderId}`);
  await store.markOrderPaid(orderId, "mock", `TEST-${Date.now()}`);
  updateTag("products");
  redirect(`/checkout/success/${orderId}`);
}

/** Sends the shopper to the live gateway for an existing unpaid order (auction wins, retries). */
export async function startOrderPayment(orderId: string) {
  const store = getStore();
  const order = await store.getOrder(orderId);
  if (!order) throw new StoreError("Order not found");
  if (order.source === "auction") {
    const user = await getCurrentUser();
    if (!user || user.id !== order.userId) throw new StoreError("Order not found");
  }
  if (order.status !== "pending_payment") redirect(`/checkout/success/${orderId}`);
  if (!order.shippingMethod) redirect(`/checkout/pay/${orderId}`);
  const { redirectUrl } = await getPaymentProvider().startPayment(order);
  redirect(redirectUrl);
}
