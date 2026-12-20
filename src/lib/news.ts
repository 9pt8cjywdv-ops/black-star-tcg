import "server-only";
import { CARD_WATCHLIST } from "./card-watchlist";
import { isSupabaseConfigured } from "./config";
import { createServiceClient } from "./supabase/server";
import { StoreError } from "./types";

export const NEWS_CATEGORIES = {
  roundup: "Weekly roundup",
  trending: "Trending",
  "new-releases": "New releases",
  "top-cards": "Top cards",
  "coming-soon": "Coming soon",
} as const;
export type NewsCategory = keyof typeof NEWS_CATEGORIES;

export type NewsSource = { title: string; url: string };

export type NewsPost = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  category: NewsCategory;
  coverImage: string | null;
  sources: NewsSource[];
  isPublished: boolean;
  publishedAt: string;
  updatedAt: string;
};

export type NewsInput = Omit<NewsPost, "id" | "updatedAt"> & { id?: string };

/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back untyped from PostgREST */

const toPost = (r: any): NewsPost => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  summary: r.summary,
  body: r.body,
  category: r.category,
  coverImage: r.cover_image,
  sources: Array.isArray(r.sources) ? r.sources : [],
  isPublished: r.is_published,
  publishedAt: r.published_at,
  updatedAt: r.updated_at,
});

const db = () => createServiceClient();

export async function listNews(opts: { includeDrafts?: boolean; category?: NewsCategory; limit?: number } = {}) {
  if (!isSupabaseConfigured) return [];
  let q = db().from("news_posts").select("*").order("published_at", { ascending: false }).limit(opts.limit ?? 50);
  if (!opts.includeDrafts) q = q.eq("is_published", true).lte("published_at", new Date().toISOString());
  if (opts.category) q = q.eq("category", opts.category);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []).map(toPost);
}

export async function getNewsBySlug(slug: string, includeDrafts = false) {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await db().from("news_posts").select("*").eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  const post = data ? toPost(data) : null;
  if (post && !includeDrafts && (!post.isPublished || Date.parse(post.publishedAt) > Date.now())) return null;
  return post;
}

export async function getNewsById(id: string) {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await db().from("news_posts").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toPost(data) : null;
}

export async function saveNews(input: NewsInput) {
  if (!isSupabaseConfigured) throw new StoreError("News needs the live database");
  const row = {
    slug: input.slug,
    title: input.title,
    summary: input.summary,
    body: input.body,
    category: input.category,
    cover_image: input.coverImage,
    sources: input.sources,
    is_published: input.isPublished,
    published_at: input.publishedAt,
    updated_at: new Date().toISOString(),
  };
  const { error } = input.id
    ? await db().from("news_posts").update(row).eq("id", input.id)
    : await db().from("news_posts").insert(row);
  if (error) {
    if (error.code === "23505") throw new StoreError("Another post already uses that web address (slug)");
    if (error.code === "23514") throw new StoreError("The slug may only use lowercase letters, numbers and dashes");
    throw new Error(error.message);
  }
}

export async function deleteNews(id: string) {
  const { error } = await db().from("news_posts").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "post";

/* ---------------------------------------------------------------- price board */

export type CardPrice = {
  cardId: string;
  name: string;
  setName: string;
  localId: string;
  rarity: string | null;
  imageUrl: string | null;
  usdMarket: number | null;
  eurAvg7: number | null;
  eurAvg30: number | null;
  source: "recent" | "watchlist";
  updatedAt: string;
};

const toCard = (r: any): CardPrice => ({
  cardId: r.card_id,
  name: r.name,
  setName: r.set_name,
  localId: r.local_id,
  rarity: r.rarity,
  imageUrl: r.image_url,
  usdMarket: r.usd_market === null ? null : Number(r.usd_market),
  eurAvg7: r.eur_avg7 === null ? null : Number(r.eur_avg7),
  eurAvg30: r.eur_avg30 === null ? null : Number(r.eur_avg30),
  source: r.source ?? "recent",
  updatedAt: r.updated_at,
});

export async function priceBoard() {
  if (!isSupabaseConfigured) return { allTime: [], top: [], rising: [], updatedAt: null as string | null };
  const { data, error } = await db().from("card_prices").select("*");
  if (error) throw new Error(error.message);
  const cards = (data ?? []).map(toCard);
  const priced = cards.filter((c) => c.usdMarket !== null).sort((a, b) => b.usdMarket! - a.usdMarket!);
  const allTime = priced.slice(0, 20);
  const top = priced.filter((c) => c.source === "recent").slice(0, 10);
  const rising = cards
    .filter((c) => c.eurAvg7 !== null && c.eurAvg30 !== null && c.eurAvg30 >= 8)
    .map((c) => ({ ...c, change: c.eurAvg7! / c.eurAvg30! - 1 }))
    .filter((c) => c.change >= 0.05)
    .sort((a, b) => b.change - a.change)
    .slice(0, 8);
  const updatedAt = cards.reduce<string | null>((m, c) => (!m || c.updatedAt > m ? c.updatedAt : m), null);
  const complete = cards.some((c) => c.source === "watchlist");
  return { allTime, top, rising, updatedAt: complete ? updatedAt : null };
}

const TCGDEX = "https://api.tcgdex.net/v2/en";

/** Market price of the card's main printing in USD (TCGplayer), falling back to the mid listing. */
function toRow(d: any, source: "recent" | "watchlist") {
  const tp = d.pricing?.tcgplayer ?? {};
  const variants = Object.values(tp).filter((v: any) => v && typeof v === "object") as any[];
  const usd = variants.map((v) => v.marketPrice ?? v.midPrice).filter((n) => typeof n === "number" && n > 0);
  const cm = d.pricing?.cardmarket ?? {};
  return {
    card_id: d.id,
    name: d.name,
    set_id: d.set?.id ?? "",
    set_name: d.set?.name ?? "",
    local_id: d.localId,
    rarity: d.rarity ?? null,
    image_url: d.image ? `${d.image}/low.webp` : null,
    usd_market: usd.length ? Math.max(...usd) : null,
    eur_avg7: cm.avg7 ?? null,
    eur_avg30: cm.avg30 ?? null,
    source,
    updated_at: new Date().toISOString(),
  };
}

async function getJson(url: string): Promise<any> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}

async function inBatches<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  }
  return out;
}

/**
 * Refreshes prices of the secret-rare chase cards (numbered above the set size) in the four
 * newest English main sets of the current series, from TCGdex (TCGplayer USD + Cardmarket EUR).
 */
export async function refreshCardPrices(): Promise<{ cards: number; sets: string[] }> {
  const client = db();
  const series = await getJson(`${TCGDEX}/series/me`);
  const sets = (series.sets as any[]).filter((s) => (s.cardCount?.official ?? 0) >= 60).slice(-4);
  const rows: any[] = [];
  for (const s of sets) {
    const set = await getJson(`${TCGDEX}/sets/${encodeURIComponent(s.id)}`);
    const official = set.cardCount?.official ?? 0;
    const chase = (set.cards as any[]).filter((c) => Number(c.localId) > official);
    const details = await inBatches(chase, 6, (c) => getJson(`${TCGDEX}/cards/${encodeURIComponent(c.id)}`).catch(() => null));
    for (const d of details) if (d) rows.push(toRow(d, "recent"));
  }
  const seen = new Set(rows.map((r) => r.card_id));
  const watch = CARD_WATCHLIST.filter((id) => !seen.has(id));
  const watched = await inBatches(watch, 6, (id) => getJson(`${TCGDEX}/cards/${encodeURIComponent(id)}`).catch(() => null));
  for (const d of watched) if (d) rows.push(toRow(d, "watchlist"));
  if (rows.length) {
    const { error } = await client.from("card_prices").upsert(rows, { onConflict: "card_id" });
    if (error) throw new Error(error.message);
    // Drop cards from sets that have rotated off the board.
    await client
      .from("card_prices")
      .delete()
      .eq("source", "recent")
      .not("set_id", "in", `(${sets.map((s) => `"${s.id}"`).join(",")})`);
    await client
      .from("card_prices")
      .delete()
      .eq("source", "watchlist")
      .not("card_id", "in", `(${CARD_WATCHLIST.map((id) => `"${id}"`).join(",")})`);
  }
  return { cards: rows.length, sets: sets.map((s) => s.name) };
}

/** True if prices are missing or older than a day, and no refresh started in the last 10 minutes. */
export async function pricesNeedRefresh(updatedAt: string | null): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  if (updatedAt && Date.now() - Date.parse(updatedAt) < 24 * 3600_000) return false;
  const client = db();
  const { data } = await client.from("app_settings").select("value").eq("key", "card_prices_refresh_started").maybeSingle();
  const started = data ? Date.parse((data as any).value) : 0;
  if (Date.now() - started < 10 * 60_000) return false;
  await client.from("app_settings").upsert({ key: "card_prices_refresh_started", value: new Date().toISOString(), updated_at: new Date().toISOString() });
  return true;
}
