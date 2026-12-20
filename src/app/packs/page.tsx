import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductImage } from "@/components/product-image";
import { getCurrentUser } from "@/lib/auth";
import { formatZar } from "@/lib/money";
import { expectedValue, getPool, listTiers, packsLive, tierCapacity } from "@/lib/packs";
import { BuyForm } from "./buy-form";

export const metadata: Metadata = { title: "Digital packs" };

const pct = (x: number) => (x === 0 ? "0%" : x < 0.001 ? "<0.1%" : `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`);

export default function PacksPage() {
  return (
    <div className="container-bst pt-8 pb-12">
      <Suspense fallback={<p className="text-muted">Loading packs…</p>}>
        <Packs />
      </Suspense>
    </div>
  );
}

async function Packs() {
  await connection();
  const [live, user] = await Promise.all([packsLive(), getCurrentUser()]);
  if (!live && !user?.isAdmin) {
    return (
      <div className="max-w-2xl">
        <h1 className="font-display text-4xl font-bold">Digital packs</h1>
        <p className="mt-3 text-soft">Rip packs online and win real graded cards from our vault. Coming soon.</p>
      </div>
    );
  }
  const tiers = await listTiers({ includeInactive: user?.isAdmin });
  const details = await Promise.all(tiers.map(async (t) => ({ t, pool: await getPool(t.id), left: await tierCapacity(t.id) })));
  return (
    <div className="flex flex-col gap-8">
      {!live && (
        <p className="rounded-xl border border-danger/50 bg-panel p-4 text-sm text-soft">
          <strong className="text-text">Admin preview.</strong> Digital packs are switched off for customers. Turn them on in Admin → Packs.
        </p>
      )}
      <div className="max-w-3xl">
        <span className="eyebrow text-gold">Digital packs</span>
        <h1 className="mt-2 font-display text-4xl font-bold md:text-5xl">Rip a pack. Win a real card.</h1>
        <p className="mt-3 text-soft">
          Each pack gives you one real card from our stock, picked at random using the odds shown below. Keep it in your vault, have it shipped to
          your Pudo locker or PostNet branch, or sell it back to us. Every card shown is physically here in Centurion.
        </p>
        <p className="mt-2 text-sm">
          {user ? <Link href="/packs/mine" className="text-gold underline">Your packs and cards</Link> : <Link href="/login?next=/packs" className="text-gold underline">Sign in to buy packs</Link>}
        </p>
      </div>
      {details.length === 0 && <p className="text-muted">No packs yet.</p>}
      {details.map(({ t, pool, left }) => (
        <section key={t.id} className="card flex flex-col gap-5 p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl font-bold">{t.name} {!t.isActive && <span className="text-base text-danger">(hidden)</span>}</h2>
              {t.description && <p className="mt-1 text-soft">{t.description}</p>}
            </div>
            <span className="font-display text-3xl font-bold text-gold">{formatZar(t.priceCents)}</span>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-muted">Average card value</dt><dd className="font-semibold">{formatZar(expectedValue(pool))}</dd></div>
            <div><dt className="text-muted">Best card</dt><dd className="font-semibold">{pool[0] ? formatZar(pool[0].valueCents) : "—"}</dd></div>
            <div><dt className="text-muted">Sell-back offer</dt><dd className="font-semibold">{t.buybackPct}% of card value</dd></div>
            <div><dt className="text-muted">Packs left</dt><dd className="font-semibold">{left}</dd></div>
          </dl>
          <details className="rounded-xl border border-line p-4">
            <summary className="cursor-pointer font-semibold">Every card and its odds</summary>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {pool.map((c) => (
                <li key={c.productId} className={`flex items-center gap-3 ${c.chance ? "" : "opacity-40"}`}>
                  <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded bg-panel-2">
                    <ProductImage src={c.imageUrl} alt="" sizes="40px" className="object-contain" />
                  </div>
                  <span className="flex-1 text-sm">{c.name}</span>
                  <span className="text-right text-sm">
                    <span className="block font-semibold">{formatZar(c.valueCents)}</span>
                    <span className="text-muted">{c.chance ? pct(c.chance) : "Pulled"}</span>
                  </span>
                </li>
              ))}
            </ul>
          </details>
          {user ? (
            <BuyForm tierId={t.id} price={formatZar(t.priceCents)} soldOut={left < 1} />
          ) : (
            <Link href="/login?next=/packs" className="btn-gold self-start">Sign in to buy</Link>
          )}
        </section>
      ))}
      <p className="text-xs text-muted">
        Odds change as cards are pulled and are shown live. Card values are our shop prices. 18+ only. Packs can&apos;t be returned once opened.
      </p>
    </div>
  );
}
