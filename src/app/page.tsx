import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { LotCard } from "@/components/lot-card";
import { ProductCard } from "@/components/product-card";
import { GAMES, type Game } from "@/lib/catalog";
import { getCatalog } from "@/lib/queries";
import { getStore } from "@/lib/store";

const GAME_BLURBS: Record<Game, string> = {
  pokemon: "Sealed, singles, Japanese",
  "one-piece": "Booster boxes and extra boosters",
  "dragon-ball": "Fusion World boxes and packs",
  sports: "Topps Premier League and more",
};

export default function HomePage() {
  return (
    <>
      <section className="container-bst flex flex-wrap gap-6 pt-10 pb-8">
        <div className="card relative flex flex-[2_1_560px] flex-col gap-5 overflow-hidden p-8 md:p-14">
          <span className="eyebrow text-cyan">New sets just landed</span>
          <h1 className="max-w-[620px] font-display text-4xl leading-[1.02] font-bold md:text-6xl">
            Rip, slab and bid on the cards you chase.
          </h1>
          <p className="max-w-[520px] text-lg leading-relaxed text-soft">
            Sealed booster boxes and packs, hand-picked singles and PSA slabs, plus a weekly auction house. Shipped
            from South Africa, priced in Rand.
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link href="/shop?view=sealed" className="btn-gold">Shop sealed</Link>
            <Link href="/auctions" className="btn border border-cyan text-cyan hover:bg-cyan-deep">Live auctions</Link>
          </div>
        </div>
        <div className="flex flex-[1_1_320px] flex-col gap-6">
          <Link href="/shop?view=singles" className="card flex min-h-40 flex-1 flex-col justify-end gap-1 p-8 hover:border-gold">
            <span className="text-sm text-muted">Singles &amp; graded</span>
            <span className="font-display text-2xl font-bold">PSA slabs &amp; chase cards</span>
          </Link>
          <Link href="/shop?view=preorders" className="card flex min-h-40 flex-1 flex-col justify-end gap-1 p-8 hover:border-gold">
            <span className="text-sm text-muted">Coming soon</span>
            <span className="font-display text-2xl font-bold">Pre-order the next set</span>
          </Link>
        </div>
      </section>

      <section className="container-bst py-6" aria-labelledby="games">
        <h2 id="games" className="mb-5 font-display text-2xl font-bold">Shop by game</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
          {(Object.keys(GAMES) as Game[]).map((g) => (
            <Link key={g} href={`/shop?game=${g}`} className="card flex flex-col gap-1.5 p-6 hover:border-gold">
              <span className="font-display text-xl font-bold">{GAMES[g]}</span>
              <span className="text-sm text-muted">{GAME_BLURBS[g]}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container-bst py-10" aria-labelledby="best">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 id="best" className="font-display text-2xl font-bold">Best sellers</h2>
          <Link href="/shop" className="font-semibold text-gold hover:text-gold-hi">View all</Link>
        </div>
        <BestSellers />
      </section>

      <section className="container-bst py-6" aria-labelledby="lots">
        <div className="rounded-2xl border border-cyan-deep bg-[#11111a] p-6 md:p-8">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="eyebrow text-cyan">Auction house · live now</span>
              <h2 id="lots" className="font-display text-2xl font-bold">This week&apos;s lots close Friday 19:30</h2>
            </div>
            <Link href="/auctions" className="font-semibold text-cyan hover:underline">See all lots</Link>
          </div>
          <Suspense fallback={<p className="text-muted">Loading lots…</p>}>
            <LiveLots />
          </Suspense>
        </div>
      </section>

      <section className="container-bst grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-6 py-12">
        {[
          ["Sealed and authentic", "Stock from official distributors, never resealed."],
          ["Packed like a slab", "Sleeved, top-loaded and boxed for every courier trip."],
          ["Pay your way", "Card and instant EFT at checkout."],
          ["Weekly auctions", "No-reserve lots every Friday, with live bidding."],
        ].map(([t, d]) => (
          <div key={t} className="flex flex-col gap-1.5 border-t-2 border-gold pt-4">
            <span className="font-semibold">{t}</span>
            <span className="text-sm leading-relaxed text-muted">{d}</span>
          </div>
        ))}
      </section>
    </>
  );
}

async function BestSellers() {
  const featured = (await getCatalog({ view: "all" })).filter((p) => p.isFeatured).slice(0, 4);
  if (featured.length === 0) return <p className="text-muted">Mark products as featured in the admin to show them here.</p>;
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5">
      {featured.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < 2} />
      ))}
    </div>
  );
}

async function LiveLots() {
  await connection(); // live bid data: always read at request time
  const lots = (await getStore().listLots({ includeDrafts: false })).filter((l) => l.status === "published").slice(0, 3);
  if (lots.length === 0) return <p className="text-muted">No live lots right now. New lots go up every week.</p>;
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
      {lots.map((l) => (
        <LotCard key={l.id} lot={l} />
      ))}
    </div>
  );
}
