import type { Metadata } from "next";
import Link from "next/link";
import { after, connection } from "next/server";
import { Suspense } from "react";
import { formatZar } from "@/lib/money";
import { listNews, NEWS_CATEGORIES, priceBoard, usdToZar, pricesNeedRefresh, refreshCardPrices, type CardPrice, type NewsCategory } from "@/lib/news";

export const metadata: Metadata = {
  title: "Pokémon news",
  description: "What's new, what's trending, the top cards and what's coming soon in the Pokémon TCG.",
};
export const maxDuration = 60;

const chip = (on: boolean) =>
  `shrink-0 rounded-full border px-4 py-2 text-sm whitespace-nowrap ${on ? "border-gold text-gold" : "border-line text-soft hover:border-muted"}`;

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg", day: "numeric", month: "long", year: "numeric" });

export default function NewsPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  return (
    <div className="container-bst pt-8 pb-12">
      <span className="eyebrow text-cyan">Pokémon news</span>
      <h1 className="mt-2 font-display text-4xl font-bold md:text-5xl">What&apos;s new, what&apos;s hot, what&apos;s next.</h1>
      <p className="mt-3 max-w-2xl text-soft">
        A weekly roundup of the Pokémon TCG: new releases, the cards everyone&apos;s chasing, and what&apos;s coming soon
        that&apos;s worth your money. Card prices update every day.
      </p>
      <Suspense fallback={<p className="mt-8 text-muted">Loading…</p>}>
        <Body searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Body({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  await connection();
  const { c } = await searchParams;
  const category = c && c in NEWS_CATEGORIES ? (c as NewsCategory) : undefined;
  const [posts, board, fx] = await Promise.all([listNews({ category }), priceBoard(), usdToZar()]);
  const rate = fx?.rate ?? null;
  if (await pricesNeedRefresh(board.updatedAt)) {
    after(() => refreshCardPrices().catch((e) => console.error("Card price refresh failed", e)));
  }
  return (
    <>
      <nav aria-label="News categories" className="mt-8 flex flex-wrap gap-2">
        <Link href="/news" className={chip(!category)}>All</Link>
        {(Object.keys(NEWS_CATEGORIES) as NewsCategory[]).map((k) => (
          <Link key={k} href={`/news?c=${k}`} className={chip(category === k)}>{NEWS_CATEGORIES[k]}</Link>
        ))}
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <section aria-label="Articles" className="flex flex-col gap-4">
          {posts.length === 0 ? (
            <p className="card p-6 text-muted">No articles here yet. Check back soon.</p>
          ) : (
            posts.map((p) => (
              <Link key={p.id} href={`/news/${p.slug}`} className="card flex flex-col gap-2 p-5 hover:border-gold">
                <span className="text-xs text-muted">
                  <span className="text-cyan">{NEWS_CATEGORIES[p.category]}</span> · {date(p.publishedAt)}
                </span>
                <h2 className="font-display text-2xl font-bold leading-tight">{p.title}</h2>
                {p.summary && <p className="text-soft">{p.summary}</p>}
                <span className="text-sm font-semibold text-gold">Read more</span>
              </Link>
            ))
          )}
        </section>

        <aside aria-label="Card prices" className="flex flex-col gap-6">
          <PriceList title="Top 20 cards from the last 12 months" note="Most valuable chase cards from sets released in the past year. TCGplayer market price, ungraded" cards={board.top} rate={rate} />
          {board.risers.length > 0 && (
            <PriceList title="Top risers" note="7-day average vs 30-day average, Cardmarket" cards={board.risers} rate={rate} />
          )}
          {board.fallers.length > 0 && (
            <PriceList title="Top fallers" note="7-day average vs 30-day average, Cardmarket" cards={board.fallers} rate={rate} />
          )}
          {board.updatedAt ? (
            <p className="text-xs text-muted">
              Prices updated {date(board.updatedAt)}. US market prices
              {rate ? ` converted at R${rate.toFixed(2)} to the dollar` : " in dollars"}, for guidance only. South African
              prices can differ.
            </p>
          ) : (
            <p className="text-xs text-muted">Card prices are loading for the first time. Refresh in a minute.</p>
          )}
        </aside>
      </div>
    </>
  );
}

/** Rand value rounded to the nearest R10, in the shop's usual format (R4,520). */
const zar = (usd: number, rate: number) => formatZar(Math.round((usd * rate) / 10) * 1000);

function PriceList({ title, note, cards, rate }: { title: string; note: string; cards: (CardPrice & { change?: number })[]; rate: number | null }) {
  if (!cards.length) return null;
  return (
    <div className="card p-5">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <p className="mb-3 text-xs text-muted">{note}</p>
      <ol className="flex flex-col gap-3">
        {cards.map((c, i) => (
          <li key={c.cardId} className="flex items-center gap-3">
            <span className="w-5 text-right text-sm text-muted">{i + 1}</span>
            {c.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- card scans from TCGdex
              <img src={c.imageUrl} alt="" loading="lazy" className="h-14 w-10 shrink-0 rounded object-cover" />
            ) : (
              <span className="h-14 w-10 shrink-0 rounded bg-panel-2" />
            )}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-semibold">{c.name}</span>
              <span className="truncate text-xs text-muted">{c.setName} · {c.localId}{c.rarity ? ` · ${c.rarity}` : ""}</span>
            </span>
            <span className="flex flex-col items-end">
              {c.usdMarket !== null && (
                <span className="font-display text-sm font-bold text-gold">
                  {rate ? zar(c.usdMarket, rate) : `$${c.usdMarket.toLocaleString("en-US", { maximumFractionDigits: 0 })}`}
                </span>
              )}
              {c.usdMarket !== null && rate && (
                <span className="text-[11px] text-muted">${c.usdMarket.toLocaleString("en-US", { maximumFractionDigits: 0 })}</span>
              )}
              {c.change !== undefined && (
                <span className={`text-xs font-semibold ${c.change >= 0 ? "text-cyan" : "text-danger"}`}>
                  {c.change >= 0 ? "+" : "−"}{Math.abs(Math.round(c.change * 100))}%
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
