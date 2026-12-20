import "server-only";
import { BUSINESS, CHARITY } from "./business";
import { config, isSupabaseConfigured } from "./config";
import { formatZar } from "./money";
import { createServiceClient } from "./supabase/server";
import type { Order } from "./types";

/**
 * Transactional email through Resend (https://resend.com). Needs RESEND_API_KEY and the
 * blackstartcg.co.za domain verified in Resend. Without the key nothing is sent and nothing breaks.
 * Every email has a key; one with a key already in email_log is not sent again.
 */
const FROM = `Black Star TCG <${process.env.EMAIL_FROM || BUSINESS.email}>`;
const site = (path = "") => new URL(path, config.siteUrl).toString();

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);

export async function sendEmail(opts: { key?: string; to: string; subject: string; html: string; replyTo?: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  const db = isSupabaseConfigured ? createServiceClient() : null;
  if (opts.key && db) {
    const { error } = await db.from("email_log").insert({ key: opts.key, recipient: opts.to });
    if (error) return false; // already sent (or can't record it): don't risk a duplicate
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [opts.to], subject: opts.subject, html: opts.html, reply_to: opts.replyTo ?? BUSINESS.email }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return true;
  } catch (e) {
    console.error("Email failed", opts.subject, e);
    if (opts.key && db) await db.from("email_log").delete().eq("key", opts.key); // let a later attempt retry
    return false;
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Shared layout: dark header with the logo text, white body, footer with business details. */
export function layout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f2f2f5;font-family:Arial,Helvetica,sans-serif;color:#15151d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f5;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#0a0a0f;padding:20px 28px;font-size:20px;font-weight:bold;letter-spacing:1px;color:#ffffff">&#9733; BLACK STAR <span style="color:#f5c542">TCG</span></td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${esc(title)}</h1>
${body}
</td></tr>
<tr><td style="padding:18px 28px;background:#fafafa;font-size:12px;color:#6b6b7b;line-height:1.5">
${esc(BUSINESS.tradingName)} · ${esc(BUSINESS.legalName)}, Reg. ${esc(BUSINESS.registrationNumber)}<br>
Questions? Reply to this email or call ${esc(BUSINESS.phone)}. <a href="${site()}" style="color:#6b6b7b">blackstartcg.co.za</a>
</td></tr></table></td></tr></table></body></html>`;
}

const p = (text: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55">${text}</p>`;
const button = (href: string, label: string) =>
  `<p style="margin:20px 0"><a href="${href}" style="background:#f5c542;color:#0a0a0f;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px;display:inline-block">${esc(label)}</a></p>`;

function orderTable(order: Order) {
  const rows = order.items
    .map(
      (i) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;font-size:14px">${i.quantity} × ${esc(i.name)}</td><td align="right" style="padding:8px 0;border-bottom:1px solid #eee;font-size:14px">${formatZar(i.unitPriceCents * i.quantity)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px">${rows}
<tr><td style="padding:8px 0;font-size:14px;color:#6b6b7b">Shipping</td><td align="right" style="padding:8px 0;font-size:14px">${formatZar(order.shippingCents)}</td></tr>
${order.donationCents > 0 ? `<tr><td style="padding:8px 0;font-size:14px;color:#6b6b7b">Donation to ${CHARITY.name}</td><td align="right" style="padding:8px 0;font-size:14px">${formatZar(order.donationCents)}</td></tr>` : ""}
<tr><td style="padding:8px 0;font-size:16px;font-weight:bold">Total paid</td><td align="right" style="padding:8px 0;font-size:16px;font-weight:bold">${formatZar(order.totalCents)}</td></tr></table>`;
}

function deliveryLine(order: Order) {
  const a = order.shippingAddress;
  if (!a) return "";
  const service = a.service === "postnet" ? "PostNet" : "Pudo locker";
  const where = [a.line1, a.city, a.province].filter(Boolean).join(", ");
  return p(`<strong>Delivery:</strong> ${service}${where ? ` – ${esc(where)}` : ""}`);
}

const firstName = (name: string) => esc(name.trim().split(/\s+/)[0] || "there");

/* ------------------------------------------------------------------ order emails */

export async function emailOrderPaid(order: Order) {
  if (order.source === "pack" && order.shippingMethod === "collection") {
    const html = layout(`Your packs are ready, ${order.orderNumber}`, [
      p(`Hi ${firstName(order.customerName)}, thanks for your payment. Your digital packs are waiting for you.`),
      orderTable(order),
      button(site("/packs/mine"), "Rip your packs"),
    ].join(""));
    await sendEmail({ key: `order-paid:${order.id}`, to: order.email, subject: `Your Black Star TCG packs are ready to rip`, html });
    return;
  }
  const entries = Math.floor(order.subtotalCents / 50_000);
  const html = layout(`Thanks for your order, ${order.orderNumber}`, [
    p(`Hi ${firstName(order.customerName)}, we've received your payment. We pack and dispatch within 2 working days and will email your tracking number as soon as it ships.`),
    orderTable(order),
    deliveryLine(order),
    order.donationCents > 0 ? p(`Thank you for your ${formatZar(order.donationCents)} donation to ${CHARITY.name}.`) : "",
    entries > 0 ? p(`This order earned you <strong>${entries} ${entries === 1 ? "entry" : "entries"}</strong> into the <a href="${site("/raffle")}">monthly raffle</a>.`) : "",
    order.userId ? button(site("/account"), "View your order") : "",
  ].join(""));
  await sendEmail({ key: `order-paid:${order.id}`, to: order.email, subject: `Order ${order.orderNumber} confirmed – Black Star TCG`, html });

  // Heads-up to the shop.
  const shop = layout(`New paid order ${order.orderNumber}`, [
    p(`${esc(order.customerName)} · ${esc(order.email)} · ${esc(order.phone)}`),
    orderTable(order),
    deliveryLine(order),
    order.shippingAddress?.parcels ? p(`<strong>Pack as:</strong> ${esc(order.shippingAddress.parcels)}`) : "",
    button(site("/admin/orders"), "Open orders"),
  ].join(""));
  await sendEmail({ key: `order-paid-shop:${order.id}`, to: BUSINESS.email, subject: `New order ${order.orderNumber} – ${formatZar(order.totalCents)}`, html: shop, replyTo: order.email });
}

export async function emailOrderShipped(order: Order) {
  if (!order.trackingNumber) return;
  const carrier = order.shippingAddress?.service === "postnet" ? "PostNet" : "The Courier Guy (Pudo)";
  const html = layout(`Your order ${order.orderNumber} is on its way`, [
    p(`Hi ${firstName(order.customerName)}, your parcel has been handed to ${carrier}.`),
    p(`<strong>Tracking number:</strong> <span style="font-size:17px">${esc(order.trackingNumber)}</span>`),
    deliveryLine(order),
    order.shippingAddress?.service === "pudo" || !order.shippingAddress?.service
      ? p("You'll get an SMS with your collection PIN when it reaches the locker.")
      : p("PostNet will let you know when it's ready to collect at the branch."),
    orderTable(order),
  ].join(""));
  await sendEmail({ key: `shipped:${order.id}:${order.trackingNumber}`, to: order.email, subject: `Order ${order.orderNumber} has shipped – tracking ${order.trackingNumber}`, html });
}

export async function emailAuctionWon(order: Order, lotTitle: string) {
  const html = layout("You won the auction!", [
    p(`Hi ${firstName(order.customerName)}, congratulations: you won <strong>${esc(lotTitle)}</strong> for ${formatZar(order.subtotalCents)}.`),
    p("Please choose your delivery locker or branch and pay within 48 hours to secure it."),
    button(site(`/checkout/pay/${order.id}`), "Pay for your lot"),
  ].join(""));
  await sendEmail({ key: `auction-won:${order.id}`, to: order.email, subject: `You won: ${lotTitle}`, html });
}

export async function emailRaffleWinner(to: string, name: string, prize: string, raffleId: string) {
  const html = layout("You won the Black Star TCG raffle!", [
    p(`Hi ${firstName(name)}, your entry was drawn as the winner of this month's raffle prize: <strong>${esc(prize)}</strong>.`),
    p("Reply to this email within 14 days to claim it. Let us know which Pudo locker or PostNet branch to send it to, and we'll ship it free."),
  ].join(""));
  await sendEmail({ key: `raffle-win:${raffleId}`, to, subject: `You won the raffle: ${prize}`, html });
}

/* ------------------------------------------------------------------ marketing */

export async function emailBackInStock(to: string, productName: string, slug: string, alertId: string) {
  const html = layout(`${productName} is back in stock`, [
    p(`Good news: <strong>${esc(productName)}</strong> is back at Black Star TCG. Stock is limited, so grab it while you can.`),
    button(site(`/product/${slug}`), "View product"),
    p(`<span style="font-size:12px;color:#6b6b7b">You asked us to tell you when this was back. This is a one-off email.</span>`),
  ].join(""));
  return sendEmail({ key: `back-in-stock:${alertId}`, to, subject: `Back in stock: ${productName}`, html });
}

export function unsubscribeLink(token: string) {
  return site(`/newsletter/unsubscribe?t=${encodeURIComponent(token)}`);
}

export { esc, p, button, site };
