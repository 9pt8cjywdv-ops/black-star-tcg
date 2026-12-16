import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config";
import { getStore } from "../store";
import type { Order } from "../types";

/**
 * Yoco hosted checkout (developer.yoco.com, Checkout API).
 *
 * Flow:
 * 1. startYocoCheckout() creates a checkout for the order's server-side total and
 *    stores its id on the order. The shopper pays on Yoco's page (card, Apple Pay, Google Pay).
 * 2. The order is marked paid only after Yoco confirms it, either by
 *    - a signed `payment.succeeded` webhook (handleYocoWebhook), or
 *    - our server asking Yoco about the checkout (confirmYocoOrder), e.g. when the
 *      shopper returns to the success page.
 *    Both check the amount and currency against the order before marking it paid.
 */

const API = "https://payments.yoco.com/api";
export const YOCO_WEBHOOK_SECRET_SETTING = "yoco_webhook_secret";
export const YOCO_WEBHOOK_ID_SETTING = "yoco_webhook_id";

export class YocoError extends Error {}

type YocoCheckout = {
  id: string;
  status?: string;
  amount?: number;
  currency?: string;
  paymentId?: string | null;
  redirectUrl?: string;
  metadata?: Record<string, unknown> | null;
};

function secretKey(): string {
  if (!config.yocoSecretKey) throw new YocoError("YOCO_SECRET_KEY is not set");
  return config.yocoSecretKey;
}

async function yocoFetch<T>(path: string, init: RequestInit & { idempotencyKey?: string } = {}): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secretKey()}`,
    "Content-Type": "application/json",
  };
  if (init.idempotencyKey) headers["Idempotency-Key"] = init.idempotencyKey;
  const res = await fetch(`${API}${path}`, { ...init, headers, cache: "no-store" });
  const text = await res.text();
  if (!res.ok) {
    // Never log the key; the body is Yoco's error description.
    throw new YocoError(`Yoco ${init.method ?? "GET"} ${path} failed (${res.status}): ${text.slice(0, 300)}`);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

const absolute = (path: string) => new URL(path, config.siteUrl).toString();

export function isLiveKey(): boolean {
  return config.yocoSecretKey.startsWith("sk_live_");
}

/** Creates (or, on retry, reuses) a Yoco checkout for the order and returns Yoco's payment page. */
export async function startYocoCheckout(order: Order): Promise<{ redirectUrl: string }> {
  if (order.totalCents < 200) throw new YocoError("Order total is below Yoco's minimum");
  const checkout = await yocoFetch<YocoCheckout>("/checkouts", {
    method: "POST",
    // Same order and same total → same checkout, so a double-click can't create two.
    idempotencyKey: `bst-${order.id}-${order.totalCents}`,
    body: JSON.stringify({
      amount: order.totalCents,
      currency: "ZAR",
      successUrl: absolute(`/checkout/success/${order.id}`),
      cancelUrl: absolute(`/checkout/pay/${order.id}?cancelled=1`),
      failureUrl: absolute(`/checkout/pay/${order.id}?failed=1`),
      metadata: { orderId: order.id, orderNumber: order.orderNumber },
    }),
  });
  if (!checkout.id || !checkout.redirectUrl) throw new YocoError("Yoco did not return a checkout page");
  await getStore().setPaymentCheckout(order.id, "yoco", checkout.id);
  return { redirectUrl: checkout.redirectUrl };
}

/** Do Yoco's details match this order? */
function matchesOrder(order: Order, amount: unknown, currency: unknown): boolean {
  return amount === order.totalCents && (currency === undefined || currency === "ZAR");
}

/**
 * Asks Yoco whether the order's checkout has been paid, and marks the order paid if so.
 * Safe to call repeatedly. Returns the (possibly updated) order.
 */
export async function confirmYocoOrder(order: Order): Promise<Order> {
  if (order.status !== "pending_payment" || order.paymentProvider !== "yoco" || !order.paymentReference) return order;
  if (!config.yocoSecretKey) return order;
  try {
    const c = await yocoFetch<YocoCheckout>(`/checkouts/${encodeURIComponent(order.paymentReference)}`);
    if (c.status === "completed" && matchesOrder(order, c.amount, c.currency)) {
      return await getStore().markOrderPaid(order.id, "yoco", order.paymentReference);
    }
    if (c.status === "completed") console.error(`Yoco checkout ${c.id} amount/currency does not match order ${order.orderNumber}`);
  } catch (e) {
    // The webhook is the backup; a failed lookup here just leaves the order unpaid for now.
    console.error("Yoco checkout lookup failed", e instanceof Error ? e.message : e);
  }
  return order;
}

/* ---------------- Webhooks ---------------- */

/** Standard Webhooks signature check, as Yoco documents it. */
export function verifyYocoSignature(
  secret: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  rawBody: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  const { id, timestamp, signature } = headers;
  if (!secret || !id || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowSeconds - ts) > 180) return false; // Yoco recommends 3 minutes

  const signed = `${id}.${timestamp}.${rawBody}`;
  const bare = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  // Standard Webhooks keys are base64; Yoco's guide only says to drop the prefix. Accept either form.
  const keys = [Buffer.from(bare, "base64"), Buffer.from(bare, "utf8")];
  const expected = keys.map((k) => createHmac("sha256", k).update(signed).digest());

  return signature.split(" ").some((part) => {
    const [, sig] = part.split(",", 2);
    if (!sig) return false;
    const given = Buffer.from(sig, "base64");
    return expected.some((e) => e.length === given.length && timingSafeEqual(e, given));
  });
}

export async function yocoWebhookSecret(): Promise<string> {
  return config.yocoWebhookSecret || (await getStore().getSetting(YOCO_WEBHOOK_SECRET_SETTING)) || "";
}

type WebhookEvent = {
  type?: string;
  payload?: {
    id?: string;
    amount?: number;
    currency?: string;
    status?: string;
    metadata?: { checkoutId?: string; orderId?: string } | null;
  };
};

/** Handles a verified webhook body. Returns a short note for the logs. */
export async function handleYocoEvent(event: WebhookEvent): Promise<string> {
  if (event.type !== "payment.succeeded") return `ignored ${event.type ?? "unknown"}`;
  const p = event.payload ?? {};
  const checkoutId = p.metadata?.checkoutId;
  const store = getStore();

  let order = checkoutId ? await store.findOrderByPaymentReference("yoco", checkoutId) : null;
  // If the shopper started a second checkout, the first one's id was replaced on the order.
  if (!order && p.metadata?.orderId) order = await store.getOrder(p.metadata.orderId);
  if (!order) return `no order for checkout ${checkoutId ?? "?"}`;
  if (order.status !== "pending_payment") return `order ${order.orderNumber} already ${order.status}`;
  if (!matchesOrder(order, p.amount, p.currency)) {
    console.error(`Yoco payment ${p.id} (${p.amount} ${p.currency}) does not match order ${order.orderNumber} (${order.totalCents})`);
    return `amount mismatch on ${order.orderNumber}`;
  }
  await store.markOrderPaid(order.id, "yoco", checkoutId ?? p.id ?? "yoco");
  return `paid ${order.orderNumber}`;
}

/** Registers this site's webhook with Yoco and saves the signing secret. Admin only. */
export async function registerYocoWebhook(): Promise<{ url: string }> {
  const url = absolute("/api/payments/yoco");
  if (!url.startsWith("https://")) throw new YocoError("NEXT_PUBLIC_SITE_URL must be the live https address");
  const res = await yocoFetch<{ id?: string; secret?: string }>("/webhooks", {
    method: "POST",
    body: JSON.stringify({ name: "black-star-tcg", url }),
  });
  if (!res.secret) throw new YocoError("Yoco did not return a webhook secret");
  const store = getStore();
  await store.setSetting(YOCO_WEBHOOK_SECRET_SETTING, res.secret);
  if (res.id) await store.setSetting(YOCO_WEBHOOK_ID_SETTING, res.id);
  return { url };
}
