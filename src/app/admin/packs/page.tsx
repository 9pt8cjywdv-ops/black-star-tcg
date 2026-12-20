import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatZar } from "@/lib/money";
import { expectedValue, getPool, listOpenings, listTiers, OPENING_STATUS, packsLive, tierCapacity } from "@/lib/packs";
import { completeBuybackAction, setLiveAction } from "./actions";

export default function AdminPacks() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Digital packs</h1>
        <Link href="/admin/packs/new" className="btn-gold">New pack</Link>
      </div>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Body />
      </Suspense>
    </div>
  );
}

async function Body() {
  await connection();
  const [live, tiers, openings] = await Promise.all([packsLive(), listTiers({ includeInactive: true }), listOpenings()]);
  const stats = await Promise.all(tiers.map(async (t) => {
    const pool = await getPool(t.id);
    return { t, ev: expectedValue(pool), cards: pool.length, left: await tierCapacity(t.id) };
  }));
  const sellBacks = openings.filter((o) => o.status === "buyback_requested");
  const recent = openings.filter((o) => o.status !== "unopened").slice(0, 30);
  return (
    <>
      <section className={`card flex flex-wrap items-center justify-between gap-3 p-5 ${live ? "border-cyan-deep" : "border-danger/50"}`}>
        <div>
          <p className="font-semibold">{live ? "Live: customers can buy and rip packs." : "Off: only admins can see /packs."}</p>
          <p className="text-sm text-muted">Get legal sign-off under the National Gambling Act before switching this on.</p>
        </div>
        <form action={setLiveAction.bind(null, !live)}>
          <button type="submit" className={live ? "btn-ghost" : "btn-gold"}>{live ? "Switch off" : "Switch on for customers"}</button>
        </form>
      </section>

      <div className="flex flex-col gap-3">
        {stats.map(({ t, ev, cards, left }) => (
          <Link key={t.id} href={`/admin/packs/${t.id}`} className="card flex flex-wrap items-center gap-x-6 gap-y-1 p-4 hover:border-gold">
            <span className="font-display text-xl font-bold text-gold">{t.name}</span>
            <span>{formatZar(t.priceCents)}</span>
            <span className="text-sm text-muted">{cards} cards in pool · {left} packs left</span>
            <span className={`text-sm ${ev < t.priceCents ? "text-soft" : "text-danger"}`}>Average value {formatZar(ev)}</span>
            {!t.isActive && <span className="text-sm text-danger">Hidden</span>}
          </Link>
        ))}
        {stats.length === 0 && <p className="text-muted">No packs yet. Create one, then add cards to it.</p>}
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-bold">Sell-back requests ({sellBacks.length})</h2>
        <p className="text-sm text-muted">Pay the customer by EFT, then mark it done. The card goes back into stock.</p>
        {sellBacks.map((o) => (
          <div key={o.id} className="card flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
            <span className="font-semibold">{o.cardName}</span>
            <span className="text-muted">{o.tierName}</span>
            <span>Pay <strong className="text-gold">{formatZar(o.buybackCents ?? 0)}</strong></span>
            <form action={completeBuybackAction.bind(null, o.id)} className="ml-auto">
              <button type="submit" className="btn-gold py-1.5">Paid, put back in stock</button>
            </form>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-2xl font-bold">Recent pulls</h2>
        <ul className="card divide-y divide-line text-sm">
          {recent.map((o) => (
            <li key={o.id} className="flex flex-wrap justify-between gap-3 p-3">
              <span>{o.cardName} <span className="text-muted">({o.tierName})</span></span>
              <span>{formatZar(o.valueCents ?? 0)} · {OPENING_STATUS[o.status]}</span>
            </li>
          ))}
          {recent.length === 0 && <li className="p-3 text-muted">No packs ripped yet.</li>}
        </ul>
      </section>
    </>
  );
}
