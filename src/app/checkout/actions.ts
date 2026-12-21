"use server";

import { updateTag } from "next/cache";
import { CHARITY } from "@/lib/business";
import { s18aSchema, saveS18aRequest, type S18aInput } from "@/lib/s18a";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { getPaymentProvider, PaymentsNotConfiguredError } from "@/lib/payments";
import { SHOP_CLOSED_MESSAGE, shopIsOpen } from "@/lib/opening";
import { lockerRate, lockersOnline, searchLockers } from "@/lib/pudo";
import { packParcels, postnetCents, PUDO_BOXES, PUDO_FALLBACK_CENTS, roundUpRand, type ShipItem } from "@/lib/shipping";
import { getStore } from "@/lib/store";
import { StoreError, type ShippingAddress } from "@/lib/types";
import { cartLinesSchema, pickupSchema, checkoutSchema, contactSchema, firstIssue, shippingTargetSchema } from "@/lib/validation";
import { z } from "zod";

/**
 * Shipping is worked out per order (what was ordered, where it goes, from Midstream) and charged
 * at checkout. The database functions charge `flatShippingCents` whenever the subtotal is below
 * the threshold, so an unreachable threshold makes them charge exactly the computed amount.
 */
const NO_FREE_SHIPPING = 2_147_483_647;
const charge = (cents: number) => ({ freeShippingThresholdCents: NO_FREE_SHIPPING, flatShippingCents: cents });

type Pickup = z.infer<typeof pickupSchema>;
export type ShippingQuote = { cents: number; parcels: string; detail: string; live: boolean };

/** Prices delivery of these items to a Pudo locker or PostNet branch. */
async function priceShipping(items: ShipItem[], to: Pickup): Promise<ShippingQuote | { error: string }> {
  if (to.service === "postnet") {
    const cents = postnetCents(items);
    return { cents, parcels: "PostNet2PostNet", detail: "PostNet2PostNet, same price countrywide", live: true };
  }
  const online = await lockersOnline();
  if (online) {
    if (!/^[A-Za-z0-9-]{2,20}$/.test(to.terminalId)) return { error: "Choose your Pudo locker from the list" };
  }
  const parcels = packParcels(items);
  const quoted =
    online && to.terminalId
      ? await lockerRate(
          to.terminalId,
          parcels.map((p) => {
            const [length, width, height] = PUDO_BOXES[p.size].cm;
            return { length, width, height, kg: p.kg };
          }),
        )
      : null;
  const live = Boolean(quoted);
  const cents = roundUpRand(quoted ? quoted.cents : parcels.reduce((s, p) => s + PUDO_FALLBACK_CENTS[p.size], 0));
  const counts = new Map<string, number>();
  for (const p of parcels) counts.set(p.size, (counts.get(p.size) ?? 0) + 1);
  const kg = Math.round(parcels.reduce((s, p) => s + p.kg, 0) * 10) / 10;
  const boxes = [...counts].map(([size, n]) => `${n} × Pudo ${size} box`).join(" + ");
  const dims = parcels.length === 1 ? ` (${PUDO_BOXES[parcels[0].size].dims})` : "";
  return { cents, parcels: `${boxes}, ${kg} kg`, detail: `${boxes}${dims}`, live };
}

async function shipItemsForCart(lines: { productId: string; quantity: number }[]): Promise<ShipItem[]> {
  const products = await getStore().getProductsByIds(lines.map((l) => l.productId));
  const byId = new Map(products.map((p) => [p.id, p]));
  return lines.map((l) => ({ type: byId.get(l.productId)?.type ?? "single", quantity: l.quantity }));
}

/** Locker search for the checkout: by text, or nearest to the shopper's location. */
export async function findPudoLockers(raw: unknown) {
  const q = z
    .object({ text: z.string().trim().max(80).optional(), lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional() })
    .safeParse(raw);
  if (!q.success) return { ok: true as const, online: true, lockers: [] };
  const online = await lockersOnline();
  const found = online ? await searchLockers(q.data) : [];
  return {
    ok: true as const,
    online,
    lockers: found.map((l) => ({ code: l.code, name: l.name, address: l.address })),
  };
}

/** Live shipping price for the checkout summary. */
export async function quoteShipping(rawItems: unknown, rawTo: unknown): Promise<{ ok: true; quote: ShippingQuote } | { ok: false; error: string }> {
  const items = cartLinesSchema.safeParse(rawItems);
  if (!items.success) return { ok: false, error: firstIssue(items.error) };
  const to = shippingTargetSchema.safeParse(rawTo);
  if (!to.success) return { ok: false, error: "Choose Pudo locker or PostNet" };
  const result = await priceShipping(await shipItemsForCart(items.data), {
    line1: "", city: "", province: "", postalCode: "", ...to.data,
  });
  return "error" in result ? { ok: false, error: result.error } : { ok: true, quote: result };
}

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
  return {
    ok: true,
    quote: { lines, subtotalCents: subtotal, shippingCents: 0, totalCents: subtotal, freeShippingThresholdCents: 0, flatShippingCents: 0 },
  };
}

const SHIP_ONLY = "Choose a Pudo locker or PostNet branch for delivery.";

export type PlaceOrderResult = { ok: true; redirectUrl: string } | { ok: false; error: string };

/** Optional donation: nothing, or a whole number of rand from R10 to R100,000. */
function donationFrom(raw: unknown): number | { error: string } {
  const cents = Number(raw ?? 0);
  if (!Number.isInteger(cents) || cents < 0) return { error: "Enter the donation as a whole number of rand" };
  if (cents === 0) return 0;
  if (cents < CHARITY.minCents) return { error: "Donations start at R10" };
  if (cents > 10_000_000 || cents % 100 !== 0) return { error: "Enter the donation as a whole number of rand, up to R100,000" };
  return cents;
}

export async function placeOrder(raw: unknown): Promise<PlaceOrderResult> {
  if (!shopIsOpen() && !(await getCurrentUser())?.isAdmin) return { ok: false, error: SHOP_CLOSED_MESSAGE };
  const donation = donationFrom((raw as { donationCents?: unknown } | null)?.donationCents);
  if (typeof donation !== "number") return { ok: false, error: donation.error };
  const rawS18a = (raw as { s18a?: unknown } | null)?.s18a;
  let s18a: S18aInput | null = null;
  if (donation > 0 && rawS18a) {
    const r = s18aSchema.safeParse(rawS18a);
    if (!r.success) return { ok: false, error: firstIssue(r.error) };
    s18a = r.data;
  }
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const input = parsed.data;
  if (input.shippingMethod !== "courier") return { ok: false, error: SHIP_ONLY };
  const to = input.shippingAddress as Pickup;
  const shipping = await priceShipping(await shipItemsForCart(input.items), to);
  if ("error" in shipping) return { ok: false, error: shipping.error };
  try {
    const provider = getPaymentProvider();
    const user = await getCurrentUser();
    const store = getStore();
    let order = await store.createShopOrder(
      {
        userId: user?.id ?? null,
        email: input.email,
        customerName: input.customerName,
        phone: input.phone,
        shippingMethod: input.shippingMethod,
        shippingAddress: { ...to, parcels: shipping.parcels } as ShippingAddress,
        items: input.items,
      },
      charge(shipping.cents),
    );
    if (donation > 0) order = await store.setOrderDonation(order.id, donation);
    if (s18a) await saveS18aRequest(order.id, s18a);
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
  const a = pickupSchema.safeParse(
    Object.fromEntries(["service", "line1", "city", "province", "terminalId"].map((k) => [k, form.get(k) ?? ""])),
  );
  if (!a.success) return { error: firstIssue(a.error) };
  // Auction lots are cards and slabs: they ship like graded cards.
  const items: ShipItem[] = order.items.map((i) => ({ type: "graded", quantity: i.quantity }));
  const shipping = await priceShipping(items, a.data);
  if ("error" in shipping) return { error: shipping.error };
  const address: ShippingAddress = { ...a.data, parcels: shipping.parcels };
  try {
    await store.setOrderShipping(
      orderId,
      { method, address, phone: contact.data.phone, customerName: contact.data.customerName },
      charge(shipping.cents),
    );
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
  if (order.source === "auction" || order.source === "pack") {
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
  if (order.source === "auction" || order.source === "pack") {
    const user = await getCurrentUser();
    if (!user || user.id !== order.userId) throw new StoreError("Order not found");
  }
  if (order.status !== "pending_payment") redirect(`/checkout/success/${orderId}`);
  if (!order.shippingMethod) redirect(`/checkout/pay/${orderId}`);
  const { redirectUrl } = await getPaymentProvider().startPayment(order);
  redirect(redirectUrl);
}
