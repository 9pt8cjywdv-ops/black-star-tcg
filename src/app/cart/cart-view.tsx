"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/components/cart/cart-context";
import { formatZar } from "@/lib/money";
import { SHOP_CLOSED_MESSAGE } from "@/lib/opening";
import { useShopOpen } from "@/lib/use-shop-open";
import { quoteCart, type Quote } from "../checkout/actions";

export function CartView() {
  const { items, ready, setQuantity, remove } = useCart();
  const open = useShopOpen();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready || items.length === 0) return;
    let cancelled = false;
    quoteCart(items.map((i) => ({ productId: i.productId, quantity: i.quantity }))).then((r) => {
      if (cancelled) return;
      if (r.ok) {
        setQuote(r.quote);
        setError(null);
      } else setError(r.error);
    });
    return () => {
      cancelled = true;
    };
  }, [items, ready]);

  if (!ready) return <p className="text-muted">Loading your cart…</p>;
  if (items.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 p-10 text-center">
        <span className="text-lg">Your cart is empty.</span>
        <Link href="/shop" className="font-semibold text-gold underline">Continue shopping</Link>
      </div>
    );
  }

  const lineFor = (id: string) => quote?.lines.find((l) => l.productId === id);
  const hasProblems = quote?.lines.some((l) => l.problem) ?? false;

  return (
    <div className="flex flex-wrap items-start gap-8">
      <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-4" aria-label="Items">
        {quote && (
          <div className="rounded-xl border border-cyan-deep bg-[#11111a] px-4 py-3.5 text-[15px]">
            Orders ship to a <span className="font-semibold text-gold">Pudo locker</span> or{" "}
            <span className="font-semibold text-gold">PostNet</span> branch from Centurion. You&apos;ll see the shipping cost at checkout once you choose
            where it goes.
          </div>
        )}
        {items.map((item) => {
          const line = lineFor(item.productId);
          const unit = line?.unitPriceCents ?? item.priceCents;
          return (
            <div key={item.productId} className="card flex flex-wrap items-center gap-5 p-4">
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-panel-2">
                {item.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- small thumbnail, local or uploaded
                  <img src={item.imageUrl} alt="" className="h-full w-full object-contain" />
                )}
              </div>
              <div className="flex min-w-[200px] flex-1 flex-col gap-1">
                <Link href={`/product/${item.slug}`} className="font-semibold hover:text-gold">{item.name}</Link>
                <span className="text-sm text-muted">{formatZar(unit)} each</span>
                {line?.problem && <span className="text-sm font-semibold text-danger">{line.problem}</span>}
              </div>
              <label className="flex items-center gap-2 text-sm text-muted">
                Qty
                <select
                  className="field h-11 w-20"
                  value={item.quantity}
                  onChange={(e) => setQuantity(item.productId, Number(e.target.value))}
                >
                  {Array.from({ length: Math.max(1, Math.min(line?.available ?? item.maxQuantity, 20)) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
              <span className="min-w-24 text-right font-display text-xl font-bold text-gold">
                {formatZar(unit * item.quantity)}
              </span>
              <button
                type="button"
                aria-label={`Remove ${item.name}`}
                onClick={() => remove(item.productId)}
                className="h-11 w-11 rounded-xl border border-line text-xl text-muted hover:border-muted hover:text-text"
              >
                ×
              </button>
            </div>
          );
        })}
      </section>

      <aside className="card flex w-full flex-col gap-4 p-7 md:max-w-sm" aria-label="Summary">
        <h2 className="font-display text-2xl font-bold">Order summary</h2>
        {error && <p className="text-sm text-danger">{error}</p>}
        {quote ? (
          <dl className="flex flex-col gap-2 text-[15px]">
            <Row label="Subtotal" value={formatZar(quote.subtotalCents)} />
            <Row label="Shipping" value="Worked out at checkout" />
            <div className="mt-1 flex justify-between text-xl font-bold">
              <dt>Total</dt>
              <dd className="text-gold">{formatZar(quote.totalCents)}</dd>
            </div>
            <span className="text-xs text-muted">Prices include VAT where applicable.</span>
          </dl>
        ) : (
          <p className="text-muted">Checking prices and stock…</p>
        )}
        {hasProblems && <p className="text-sm text-danger">Fix the items marked in red before checking out.</p>}
        {!open && <p className="text-sm text-gold">{SHOP_CLOSED_MESSAGE}</p>}
        <Link
          href="/checkout"
          aria-disabled={!quote || hasProblems || !open}
          className={`btn-gold h-13 text-base ${!quote || hasProblems || !open ? "pointer-events-none opacity-50" : ""}`}
        >
          Checkout securely
        </Link>
      </aside>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
