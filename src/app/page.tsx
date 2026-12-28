import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { LotCard } from "@/components/lot-card";
import { ProductCard } from "@/components/product-card";
import { FRANCHISE } from "@/components/franchise";
import { BoxIcon, GavelIcon, LockIcon, ShieldIcon, TruckIcon } from "@/components/icons";
import { GAMES, type Game } from "@/lib/catalog";
import { getCatalog } from "@/lib/queries";
import { getStore } from "@/lib/store";

const TRUST = [
  { icon: ShieldIcon, title: "Authentic, never resealed", text: "Sealed stock from official distributors." },
  { icon: LockIcon, title: "Secure checkout", text: "Pay by card, Apple Pay, Google Pay or instant EFT." },
  { icon: TruckIcon, title: "Delivered nationwide", text: "Pudo locker or PostNet, dispatched in 24–48 hours." },
  { icon: BoxIcon, title: "Packed like a slab", text: "Sleeved, top-loaded and boxed for every trip." },
] as const;

export default function HomePage() {
  return (
    <>
      <section className="container-bst flex flex-wrap gap-5 pt-10 pb-8">
        <div className="relative flex flex-[2_1_560px] flex-col gap-6 overflow-hidden rounded-3xl border border-line-hi/70 bg-[linear-gradient(140deg,rgb(17_22_39/0.96),rgb(17_22_39/0.88)_55%,rgb(40_26_90/0.85))] p-8 backdrop-blur-md md:p-14">
          <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-purple/25 blur-3xl" />
          <span className="eyebrow relative text-gold">Pokémon · One Piece · Dragon Ball · Sports</span>
          <h1 className="relative max-w-[640px] font-display text-4xl leading-[1.02] font-bold tracking-tight md:text-[64px]">
            Rip, slab and bid on the cards you chase.
          </h1>
          <p className="relative max-w-[520px] text-lg leading-relaxed text-soft">
            Sealed booster boxes and packs, hand-picked singles and PSA slabs, plus a weekly auction house. Shipped
            from South Africa, priced in Rand.
          </p>
          <div className="relative mt-1 flex flex-wrap gap-3">
            <Link href="/shop?view=sealed" className="btn-gold h-12 px-6">Shop sealed</Link>
            <Link href="/auctions" className="btn h-12 border border-line-hi bg-ink/40 px-6 text-text hover:border-cyan hover:text-[#9cc2ff]">Live auctions</Link>
          </div>
        </div>
        <div className="flex flex-[1_1_320px] flex-col gap-5">
          <Link href="/shop?view=singles" className="group card card-hover relative flex min-h-44 flex-1 flex-col justify-end gap-1 overflow-hidden p-8 backdrop-blur-md">
            <span className="eyebrow text-muted">Singles &amp; graded</span>
            <span className="font-display text-2xl font-bold">PSA slabs &amp; chase cards</span>
            <span className="mt-1 text-sm font-semibold text-gold opacity-80 transition group-hover:opacity-100">Browse singles →</span>
          </Link>
          <Link href="/shop?view=preorders" className="group card card-hover relative flex min-h-44 flex-1 flex-col justify-end gap-1 overflow-hidden p-8 backdrop-blur-md">
            <span className="eyebrow text-muted">Coming soon</span>
            <span className="font-display text-2xl font-bold">Pre-order the next set</span>
            <span className="mt-1 text-sm font-semibold text-gold opacity-80 transition group-hover:opacity-100">See pre-orders →</span>
          </Link>
        </div>
      </section>

      <section className="container-bst py-6" aria-labelledby="games">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 id="games" className="font-display text-2xl font-bold md:text-3xl">Shop by franchise</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 min-[560px]:grid-cols-2 xl:grid-cols-4">
          {(Object.keys(GAMES) as Game[]).map((g) => (
            <Link
              key={g}
              href={`/shop?game=${g}`}
              className={`group relative flex min-h-48 flex-col justify-end overflow-hidden rounded-3xl border border-line-hi/60 p-7 transition duration-300 ease-(--ease-premium) hover:-translate-y-0.5 ${FRANCHISE[g].bg} ${FRANCHISE[g].ring}`}
            >
              <span className={`eyebrow ${FRANCHISE[g].accent}`}>{FRANCHISE[g].tagline}</span>
              <span className="mt-2 font-display text-[28px] leading-tight font-bold">{GAMES[g]}</span>
              <span className="mt-1 text-sm text-soft">{FRANCHISE[g].blurb}</span>
              <span className="absolute top-6 right-6 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-soft transition group-hover:border-gold/60 group-hover:text-gold" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container-bst py-10" aria-labelledby="best">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 id="best" className="font-display text-2xl font-bold md:text-3xl">Best sellers</h2>
          <Link href="/shop" className="font-semibold text-gold hover:text-gold-hi">View all →</Link>
        </div>
        <Suspense fallback={<div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-[520px]" />)}</div>}>
          <BestSellers />
        </Suspense>
      </section>

      <section className="container-bst py-6" aria-labelledby="lots">
        <div className="rounded-3xl border border-cyan/25 bg-[linear-gradient(140deg,rgb(17_22_39/0.95),rgb(15_30_70/0.9))] p-6 backdrop-blur-md md:p-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-2">
              <span className="eyebrow flex items-center gap-2 text-[#9cc2ff]"><GavelIcon size={16} /> Auction house · live now</span>
              <h2 id="lots" className="font-display text-2xl font-bold md:text-3xl">This week&apos;s lots close Friday 19:30</h2>
            </div>
            <Link href="/auctions" className="font-semibold text-[#9cc2ff] hover:text-text">See all lots →</Link>
          </div>
          <Suspense fallback={<p className="text-muted">Loading lots…</p>}>
            <LiveLots />
          </Suspense>
        </div>
      </section>

      <section className="container-bst py-12" aria-label="Why shop with us">
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-3xl border border-line-hi/60 bg-line/60 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-4 bg-panel/95 p-6 backdrop-blur-md">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold/30 bg-gold/10 text-gold">
                <Icon />
              </span>
              <div className="flex flex-col gap-1">
                <span className="font-semibold">{title}</span>
                <span className="text-sm leading-relaxed text-muted">{text}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

async function BestSellers() {
  const featured = (await getCatalog({ view: "all" })).filter((p) => p.isFeatured).slice(0, 4);
  if (featured.length === 0) return <p className="text-muted">Mark products as featured in the admin to show them here.</p>;
  return (
    <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-4">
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
