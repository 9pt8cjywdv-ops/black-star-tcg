"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AddressFields } from "@/components/address-fields";
import { useCart } from "@/components/cart/cart-context";
import { formatZar } from "@/lib/money";
import { placeOrder, quoteCart, type Quote } from "./actions";

export function CheckoutForm() {
  const { items, ready } = useCart();
  const router = useRouter();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [method, setMethod] = useState<"courier" | "collection">("courier");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!ready || items.length === 0) return;
    quoteCart(items.map((i) => ({ productId: i.productId, quantity: i.quantity }))).then((r) => {
      if (r.ok) setQuote(r.quote);
      else setError(r.error);
    });
  }, [items, ready]);

  if (!ready) return <p className="text-muted">Loading…</p>;
  if (items.length === 0) {
    return (
      <div className="card p-10 text-center">
        Your cart is empty. <Link href="/shop" className="font-semibold text-gold underline">Continue shopping</Link>
      </div>
    );
  }

  const blocked = !quote || quote.lines.some((l) => l.problem);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "");
    setError(null);
    startTransition(async () => {
      const result = await placeOrder({
        email: get("email"),
        customerName: get("customerName"),
        phone: get("phone"),
        shippingMethod: method,
        shippingAddress:
          method === "courier"
            ? { line1: get("line1"), line2: get("line2"), suburb: get("suburb"), city: get("city"), province: get("province"), postalCode: get("postalCode") }
            : null,
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      });
      if (result.ok) {
        // The gateway's payment page is on another site.
        if (/^https?:\/\//.test(result.redirectUrl)) window.location.assign(result.redirectUrl);
        else router.push(result.redirectUrl);
      } else setError(result.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-start gap-8" noValidate={false}>
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
        <fieldset className="card flex flex-col gap-4 p-6">
          <legend className="sr-only">Contact details</legend>
          <h2 className="font-display text-xl font-bold">Contact</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label sm:col-span-2">
              Email
              <input name="email" type="email" required autoComplete="email" className="field" />
            </label>
            <label className="label">
              Full name
              <input name="customerName" required autoComplete="name" className="field" />
            </label>
            <label className="label">
              Mobile number
              <input name="phone" type="tel" required autoComplete="tel" placeholder="082 123 4567" className="field" />
            </label>
          </div>
        </fieldset>

        <fieldset className="card flex flex-col gap-4 p-6">
          <legend className="sr-only">Delivery</legend>
          <h2 className="font-display text-xl font-bold">Delivery</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["courier", "collection"] as const).map((m) => (
              <label
                key={m}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${method === m ? "border-gold" : "border-line"}`}
              >
                <input type="radio" name="shippingMethod" value={m} checked={method === m} onChange={() => setMethod(m)} className="accent-gold" />
                <span className="flex flex-col">
                  <span className="font-semibold">{m === "courier" ? "Door-to-door courier" : "Collection point"}</span>
                  <span className="text-sm text-muted">
                    {m === "courier" ? "Tracked, 2–4 working days" : "We email the nearest pickup point"}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {method === "courier" && <AddressFields />}
        </fieldset>
      </div>

      <aside className="card flex w-full flex-col gap-4 p-7 md:max-w-sm" aria-label="Order summary">
        <h2 className="font-display text-2xl font-bold">Order summary</h2>
        {quote ? (
          <>
            <ul className="flex flex-col gap-2 text-sm">
              {quote.lines.map((l) => (
                <li key={l.productId} className="flex justify-between gap-3">
                  <span className={l.problem ? "text-danger" : "text-soft"}>
                    {l.quantity} × {l.name}
                    {l.problem ? ` (${l.problem})` : ""}
                  </span>
                  <span>{formatZar(l.unitPriceCents * l.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="flex flex-col gap-2 border-t border-line pt-4 text-[15px]">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatZar(quote.subtotalCents)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd>{quote.shippingCents === 0 ? "Free" : formatZar(quote.shippingCents)}</dd></div>
              <div className="mt-1 flex justify-between text-xl font-bold"><dt>Total</dt><dd className="text-gold">{formatZar(quote.totalCents)}</dd></div>
            </dl>
          </>
        ) : (
          <p className="text-muted">Checking prices and stock…</p>
        )}
        {error && (
          <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={blocked || pending} className="btn-gold h-13 text-base">
          {pending ? "Placing order…" : "Continue to payment"}
        </button>
        <span className="text-center text-xs text-muted">Card · Instant EFT · EFT</span>
      </aside>
    </form>
  );
}
