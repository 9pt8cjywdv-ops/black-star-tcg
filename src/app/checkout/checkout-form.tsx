"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { PickupFields } from "@/components/pickup-fields";
import { useCart } from "@/components/cart/cart-context";
import { CHARITY, charityNumbers } from "@/lib/business";
import { formatZar } from "@/lib/money";
import { placeOrder, quoteCart, quoteShipping, type Quote, type ShippingQuote } from "./actions";

export function CheckoutForm() {
  const { items, ready } = useCart();
  const router = useRouter();
  const [quote, setQuote] = useState<Quote | null>(null);
  const method = "courier" as const;
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Optional donation: none by default. "other" lets them type an amount of R10 or more.
  const [give, setGive] = useState<number | "other">(0);
  const [otherRand, setOtherRand] = useState("");
  const otherCents = Math.round(Number(otherRand) || 0) * 100;
  const donationCents = give === "other" ? otherCents : give;
  const donationBad = give === "other" && otherRand !== "" && otherCents < CHARITY.minCents;
  const giving = donationCents >= CHARITY.minCents;
  const [wantsCert, setWantsCert] = useState(false);
  const [donorType, setDonorType] = useState<"individual" | "company" | "trust">("individual");
  const [idType, setIdType] = useState<"sa_id" | "passport">("sa_id");
  const [target, setTarget] = useState<{ service: "pudo" | "postnet"; terminalId: string } | null>(null);
  const [shipResult, setShipResult] = useState<{ key: string; quote: ShippingQuote | null; note: string | null } | null>(null);
  const shipKey = target ? JSON.stringify([target, items.map((i) => [i.productId, i.quantity])]) : "";

  useEffect(() => {
    if (!ready || items.length === 0 || !target) return;
    let live = true;
    quoteShipping(items.map((i) => ({ productId: i.productId, quantity: i.quantity })), target).then((r) => {
      if (live) setShipResult({ key: shipKey, quote: r.ok ? r.quote : null, note: r.ok ? null : r.error });
    });
    return () => {
      live = false;
    };
  }, [items, ready, target, shipKey]);

  useEffect(() => {
    if (!ready || items.length === 0) return;
    quoteCart(items.map((i) => ({ productId: i.productId, quantity: i.quantity }))).then((r) => {
      if (r.ok) setQuote(r.quote);
      else setError(r.error);
    });
  }, [items, ready]);

  const ship = {
    loading: Boolean(target) && shipResult?.key !== shipKey,
    quote: shipResult?.key === shipKey ? shipResult.quote : null,
    note: shipResult?.key === shipKey ? shipResult.note : null,
  };

  if (!ready) return <p className="text-muted">Loading…</p>;
  if (items.length === 0) {
    return (
      <div className="card p-10 text-center">
        Your cart is empty. <Link href="/shop" className="font-semibold text-gold underline">Continue shopping</Link>
      </div>
    );
  }

  const blocked = !quote || quote.lines.some((l) => l.problem) || !ship.quote || ship.loading || donationBad;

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
            ? {
                service: get("service"),
                terminalId: get("terminalId"),
                line1: get("line1"),
                city: get("city"),
                province: get("province"),
              }
            : null,
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        donationCents: giving ? donationCents : 0,
        s18a:
          giving && wantsCert
            ? {
                donorType,
                donorName: get("s18aName"),
                idType: donorType === "individual" ? idType : "registration",
                idCountry: get("s18aCountry") || "South Africa",
                idNumber: get("s18aId"),
                taxNumber: get("s18aTax"),
                address: get("s18aAddress"),
              }
            : null,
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
          <p className="text-sm text-soft">
            Tracked delivery to a Pudo locker or PostNet branch anywhere in South Africa, sent from Midstream, Centurion.
            Shipping is worked out from what you ordered and where it&apos;s going.
          </p>
          <PickupFields onChange={setTarget} />
        </fieldset>

        <fieldset className="card flex flex-col gap-3 p-6">
          <legend className="sr-only">Optional donation</legend>
          <h2 className="font-display text-xl font-bold">Add a donation? <span className="text-base font-normal text-muted">(optional)</span></h2>
          <p className="text-sm text-soft">
            Black Star TCG supports <strong className="text-text">{CHARITY.name}</strong>, {CHARITY.blurb}. Add R10 or more to your order if you&apos;d like to help.
            Every rand donated goes to {CHARITY.name}, and you can ask for a Section 18A tax certificate.
            {charityNumbers() && <span className="mt-1 block text-xs text-muted">{CHARITY.name}: {charityNumbers()}</span>}
          </p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Donation amount">
            {[0, ...CHARITY.presetsCents, "other" as const].map((v) => {
              const on = give === v;
              return (
                <button
                  key={String(v)}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setGive(v)}
                  className={`rounded-xl border px-4 py-2 text-sm font-semibold ${on ? "border-gold bg-gold text-ink" : "border-line text-soft hover:border-gold"}`}
                >
                  {v === 0 ? "No thanks" : v === "other" ? "Other amount" : formatZar(v)}
                </button>
              );
            })}
          </div>
          {give === "other" && (
            <label className="label max-w-xs">
              Amount in rand (R10 or more)
              <input
                type="number"
                inputMode="numeric"
                min={CHARITY.minCents / 100}
                step={1}
                value={otherRand}
                onChange={(e) => setOtherRand(e.target.value)}
                className="field"
                placeholder="e.g. 25"
                autoFocus
              />
              {donationBad && <span className="text-sm text-danger">Donations start at R10</span>}
            </label>
          )}
          {giving && (
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={wantsCert} onChange={(e) => setWantsCert(e.target.checked)} className="mt-1 size-4 accent-[var(--color-gold)]" />
              <span>
                <span className="font-semibold text-text">I&apos;d like a Section 18A tax certificate</span>
                <span className="block text-muted">So you can claim the donation on your tax return. We email it to you after payment.</span>
              </span>
            </label>
          )}
          {giving && wantsCert && (
            <div className="grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-2">
              <label className="label">
                Donating as
                <select className="field" value={donorType} onChange={(e) => setDonorType(e.target.value as typeof donorType)}>
                  <option value="individual">An individual</option>
                  <option value="company">A company</option>
                  <option value="trust">A trust</option>
                </select>
              </label>
              <label className="label">
                {donorType === "individual" ? "Full name" : "Registered name"}
                <input name="s18aName" required className="field" autoComplete={donorType === "individual" ? "name" : "organization"} />
              </label>
              {donorType === "individual" && (
                <label className="label">
                  ID type
                  <select className="field" value={idType} onChange={(e) => setIdType(e.target.value as typeof idType)}>
                    <option value="sa_id">South African ID</option>
                    <option value="passport">Passport</option>
                  </select>
                </label>
              )}
              <label className="label">
                {donorType === "individual" ? (idType === "sa_id" ? "ID number" : "Passport number") : "Registration number"}
                <input name="s18aId" required className="field" inputMode={donorType === "individual" && idType === "sa_id" ? "numeric" : "text"} />
              </label>
              {donorType === "individual" && idType === "passport" && (
                <label className="label">
                  Country of issue
                  <input name="s18aCountry" required className="field" autoComplete="country-name" />
                </label>
              )}
              <label className="label">
                Income tax number <span className="font-normal text-muted">(optional)</span>
                <input name="s18aTax" className="field" inputMode="numeric" />
              </label>
              <label className="label sm:col-span-2">
                Address
                <textarea name="s18aAddress" required rows={2} className="field" autoComplete="street-address" />
              </label>
              <p className="text-xs text-muted sm:col-span-2">
                SARS requires these details on every Section 18A certificate. We use them only for your certificate and the charity&apos;s report to SARS.
              </p>
            </div>
          )}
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
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Shipping</dt>
                <dd className="text-right">
                  {ship.loading ? "Working it out…" : ship.quote ? formatZar(ship.quote.cents) : (ship.note ?? "Choose delivery")}
                  {ship.quote && !ship.loading && <span className="block text-xs text-muted">{ship.quote.detail}</span>}
                </dd>
              </div>
              {Math.floor(quote.subtotalCents / 50_000) > 0 && (
                <div className="flex justify-between gap-3 text-sm">
                  <dt className="text-muted">Monthly raffle</dt>
                  <dd className="text-right text-gold">
                    {Math.floor(quote.subtotalCents / 50_000)} {Math.floor(quote.subtotalCents / 50_000) === 1 ? "entry" : "entries"}
                  </dd>
                </div>
              )}
              {donationCents >= CHARITY.minCents && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Donation to {CHARITY.name}</dt>
                  <dd>{formatZar(donationCents)}</dd>
                </div>
              )}
              <div className="mt-1 flex justify-between text-xl font-bold">
                <dt>Total</dt>
                <dd className="text-gold">
                  {formatZar(quote.totalCents + (ship.quote && !ship.loading ? ship.quote.cents : 0) + (donationCents >= CHARITY.minCents ? donationCents : 0))}
                </dd>
              </div>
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
        {blocked && !pending && (
          <p className="text-center text-sm text-gold">
            {!quote
              ? "Checking prices and stock…"
              : quote.lines.some((l) => l.problem)
                ? "Fix the items marked in red to continue."
                : donationBad
                  ? "Donations start at R10, or choose No thanks."
                  : ship.loading
                    ? "Working out shipping…"
                    : "Choose your Pudo locker or PostNet branch above to continue."}
          </p>
        )}
        <span className="text-center text-xs text-muted">Card · Instant EFT · EFT</span>
      </aside>
    </form>
  );
}
