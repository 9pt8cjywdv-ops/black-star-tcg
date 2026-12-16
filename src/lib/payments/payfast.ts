import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { lookup } from "node:dns/promises";
import { config } from "../config";
import { getStore } from "../store";
import type { Order } from "../types";

/**
 * PayFast custom integration (developers.payfast.co.za/docs#step_1_form_fields).
 *
 * 1. /checkout/payfast/[orderId] renders a signed form that posts the shopper to PayFast.
 *    The amount comes from the order in our database, never from the browser.
 * 2. PayFast posts an ITN (Instant Transaction Notification) to /api/payments/payfast.
 *    The order is marked paid only if all four of PayFast's checks pass:
 *    signature, sender is PayFast, amount matches, and PayFast's server confirms it ("VALID").
 */

export const PAYFAST_HOSTS = ["www.payfast.co.za", "w1w.payfast.co.za", "w2w.payfast.co.za", "sandbox.payfast.co.za"];

export function payfastHost(): string {
  return config.payfastSandbox ? "sandbox.payfast.co.za" : "www.payfast.co.za";
}

export function payfastConfigured(): boolean {
  return Boolean(config.payfastMerchantId && config.payfastMerchantKey);
}

/** PHP's urlencode(): RFC 1738, spaces as "+", upper-case hex. PayFast signs with it. */
export function phpUrlencode(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*~]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())
    .replace(/%20/g, "+");
}

/** Signature over the pairs in the given order, skipping blanks, with the passphrase appended. */
export function payfastSignature(pairs: [string, string][], passphrase: string): string {
  let s = pairs
    .filter(([, v]) => v !== "")
    .map(([k, v]) => `${k}=${phpUrlencode(v.trim())}`)
    .join("&");
  if (passphrase) s += `&passphrase=${phpUrlencode(passphrase.trim())}`;
  return createHash("md5").update(s).digest("hex");
}

const absolute = (path: string) => new URL(path, config.siteUrl).toString();
export const centsToRand = (cents: number) => (cents / 100).toFixed(2);

/** The fields of the form that sends the shopper to PayFast, in PayFast's documented order. */
export function payfastFormFields(order: Order): { action: string; fields: [string, string][] } {
  const [first, ...rest] = order.customerName.trim().split(/\s+/);
  const fields: [string, string][] = [
    ["merchant_id", config.payfastMerchantId],
    ["merchant_key", config.payfastMerchantKey],
    ["return_url", absolute(`/checkout/success/${order.id}`)],
    ["cancel_url", absolute(`/checkout/pay/${order.id}?cancelled=1`)],
    ["notify_url", absolute("/api/payments/payfast")],
    ["name_first", (first ?? "").slice(0, 100)],
    ["name_last", rest.join(" ").slice(0, 100)],
    ["email_address", order.email.slice(0, 100)],
    ["m_payment_id", order.id],
    ["amount", centsToRand(order.totalCents)],
    ["item_name", `Black Star TCG order ${order.orderNumber}`],
  ];
  const usable = fields.filter(([, v]) => v !== "");
  usable.push(["signature", payfastSignature(usable, config.payfastPassphrase)]);
  return { action: `https://${payfastHost()}/eng/process`, fields: usable };
}

/** Marks the order as going to PayFast and returns our page that posts the form. */
export async function startPayfastCheckout(order: Order): Promise<{ redirectUrl: string }> {
  if (!payfastConfigured()) throw new Error("PayFast is not configured");
  if (order.totalCents < 500) throw new Error("Order total is below PayFast's R5 minimum");
  await getStore().setPaymentCheckout(order.id, "payfast", order.id);
  return { redirectUrl: `/checkout/payfast/${order.id}` };
}

/* ---------------- ITN ---------------- */

/** Rebuilds the string PayFast signed: every posted pair, in order, up to "signature". */
export function itnParamString(pairs: [string, string][]): string {
  const out: string[] = [];
  for (const [k, v] of pairs) {
    if (k === "signature") break;
    out.push(`${k}=${phpUrlencode(v)}`);
  }
  return out.join("&");
}

export function itnSignatureValid(pairs: [string, string][], passphrase: string): boolean {
  const given = pairs.find(([k]) => k === "signature")?.[1] ?? "";
  let s = itnParamString(pairs);
  if (passphrase) s += `&passphrase=${phpUrlencode(passphrase.trim())}`;
  const expected = createHash("md5").update(s).digest("hex");
  return given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

/** Is this IP one of PayFast's servers? */
export async function isPayfastIp(ip: string | null, resolve = lookup): Promise<boolean> {
  if (!ip) return false;
  const addresses = await Promise.all(
    PAYFAST_HOSTS.map((h) => resolve(h, { all: true }).then((r) => r.map((a) => a.address)).catch(() => [] as string[])),
  );
  return addresses.flat().includes(ip.replace(/^::ffff:/, ""));
}

/** Asks PayFast to confirm the notification is genuine. */
export async function payfastConfirms(paramString: string): Promise<boolean> {
  const res = await fetch(`https://${payfastHost()}/eng/query/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: paramString,
    cache: "no-store",
  });
  return (await res.text()).trim() === "VALID";
}

export type ItnDeps = {
  sourceIp: string | null;
  checkIp?: (ip: string | null) => Promise<boolean>;
  confirm?: (paramString: string) => Promise<boolean>;
};

/** Runs PayFast's four checks and marks the order paid. Returns a note for the logs. */
export async function handlePayfastItn(pairs: [string, string][], deps: ItnDeps): Promise<string> {
  const data = Object.fromEntries(pairs);
  if (!itnSignatureValid(pairs, config.payfastPassphrase)) return "rejected: bad signature";
  if (!(await (deps.checkIp ?? isPayfastIp)(deps.sourceIp))) return `rejected: not from PayFast (${deps.sourceIp})`;
  if (data.merchant_id !== config.payfastMerchantId) return "rejected: wrong merchant";
  if (!(await (deps.confirm ?? payfastConfirms)(itnParamString(pairs)))) return "rejected: PayFast did not confirm";

  const store = getStore();
  const order = data.m_payment_id ? await store.getOrder(data.m_payment_id) : null;
  if (!order) return `no order ${data.m_payment_id}`;
  if (data.payment_status !== "COMPLETE") return `ignored status ${data.payment_status} for ${order.orderNumber}`;
  if (order.status !== "pending_payment") return `order ${order.orderNumber} already ${order.status}`;
  const paidCents = Math.round(Number(data.amount_gross) * 100);
  if (!Number.isFinite(paidCents) || Math.abs(paidCents - order.totalCents) > 1) {
    console.error(`PayFast ${data.pf_payment_id} paid ${data.amount_gross} but order ${order.orderNumber} is ${centsToRand(order.totalCents)}`);
    return `amount mismatch on ${order.orderNumber}`;
  }
  await store.markOrderPaid(order.id, "payfast", data.pf_payment_id || order.id);
  return `paid ${order.orderNumber}`;
}
