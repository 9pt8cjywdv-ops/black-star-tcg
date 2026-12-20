import "server-only";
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
  setId: string;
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
  setId: r.set_id,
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

export type CardMove = CardPrice & { change: number };

export async function priceBoard() {
  if (!isSupabaseConfigured) return { top: [] as CardPrice[], risers: [] as CardMove[], fallers: [] as CardMove[], updatedAt: null as string | null };
  const { data, error } = await db().from("card_prices").select("*").eq("source", "recent");
  if (error) throw new Error(error.message);
  const cards = (data ?? []).map(toCard);
  const top = cards
    .filter((c) => c.usdMarket !== null)
    .sort((a, b) => b.usdMarket! - a.usdMarket!)
    .slice(0, 20);
  // Week-on-month move from Cardmarket: 7-day average vs 30-day average. Cheap cards are left out.
  const moves = cards
    .filter((c) => c.eurAvg7 !== null && c.eurAvg30 !== null && c.eurAvg30 >= 8)
    .map((c) => ({ ...c, change: c.eurAvg7! / c.eurAvg30! - 1 }));
  const risers = moves.filter((c) => c.change >= 0.05).sort((a, b) => b.change - a.change).slice(0, 10);
  const fallers = moves.filter((c) => c.change <= -0.05).sort((a, b) => a.change - b.change).slice(0, 10);
  const updatedAt = cards.reduce<string | null>((m, c) => (!m || c.updatedAt > m ? c.updatedAt : m), null);
  return { top, risers, fallers, updatedAt };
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
/**
 * Refreshes prices of the chase cards (numbered above the set size) in every English main set
 * released in the last 12 months, from TCGdex (TCGplayer USD + Cardmarket EUR).
 */
export async function refreshCardPrices(): Promise<{ cards: number; sets: string[] }> {
  const client = db();
  const cutoff = Date.now() - 365 * 24 * 3600_000;
  const candidates: any[] = [];
  for (const serie of ["sv", "me"]) {
    const s = await getJson(`${TCGDEX}/series/${serie}`).catch(() => null);
    if (s) candidates.push(...(s.sets as any[]).filter((x) => (x.cardCount?.official ?? 0) >= 60));
  }
  const rows: any[] = [];
  const used: { id: string; name: string }[] = [];
  for (const c of candidates.slice(-12)) {
    const set = await getJson(`${TCGDEX}/sets/${encodeURIComponent(c.id)}`).catch(() => null);
    if (!set?.releaseDate || Date.parse(set.releaseDate) < cutoff) continue;
    used.push({ id: set.id, name: set.name });
    const official = set.cardCount?.official ?? 0;
    const chase = (set.cards as any[]).filter((x) => Number(x.localId) > official);
    const details = await inBatches(chase, 6, (x) => getJson(`${TCGDEX}/cards/${encodeURIComponent(x.id)}`).catch(() => null));
    for (const d of details) if (d) rows.push(toRow(d, "recent"));
  }
  if (rows.length) {
    const { error } = await client.from("card_prices").upsert(rows, { onConflict: "card_id" });
    if (error) throw new Error(error.message);
    // Drop cards from sets older than 12 months, and anything left from the old watchlist.
    await client.from("card_prices").delete().not("set_id", "in", `(${used.map((s) => `"${s.id}"`).join(",")})`);
    await client.from("card_prices").delete().eq("source", "watchlist");
  }
  await client.from("app_settings").upsert({ key: "card_prices_scope", value: PRICE_SCOPE, updated_at: new Date().toISOString() });
  return { cards: rows.length, sets: used.map((s) => s.name) };
}

/** Bump when the board's card selection changes, so the next page view refreshes at once. */
const PRICE_SCOPE = "sets-12-months";

/**
 * US dollar to Rand rate, refreshed at most once a day (European Central Bank rate via
 * Frankfurter, with open.er-api.com as a fallback). Null if neither can be reached.
 */
export async function usdToZar(): Promise<{ rate: number; date: string } | null> {
  if (!isSupabaseConfigured) return null;
  const client = db();
  const { data } = await client.from("app_settings").select("value").eq("key", "usd_zar").maybeSingle();
  let cached: { rate: number; date: string; fetchedAt: string } | null = null;
  try {
    cached = data ? JSON.parse((data as any).value) : null;
  } catch {
    cached = null;
  }
  if (cached && Date.now() - Date.parse(cached.fetchedAt) < 24 * 3600_000) return cached;
  const sources: [string, (j: any) => number | undefined, (j: any) => string | undefined][] = [
    ["https://api.frankfurter.app/latest?from=USD&to=ZAR", (j) => j?.rates?.ZAR, (j) => j?.date],
    ["https://open.er-api.com/v6/latest/USD", (j) => j?.rates?.ZAR, (j) => j?.time_last_update_utc],
  ];
  for (const [url, pickRate, pickDate] of sources) {
    try {
      const j = await getJson(url);
      const rate = Number(pickRate(j));
      if (rate > 5 && rate < 100) {
        const fresh = { rate, date: String(pickDate(j) ?? new Date().toISOString()), fetchedAt: new Date().toISOString() };
        await client.from("app_settings").upsert({ key: "usd_zar", value: JSON.stringify(fresh), updated_at: fresh.fetchedAt });
        return fresh;
      }
    } catch (e) {
      console.error("Exchange rate unavailable", url, e);
    }
  }
  return cached;
}

/** True if prices are missing or older than a day, and no refresh started in the last 10 minutes. */
export async function pricesNeedRefresh(updatedAt: string | null): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const client = db();
  const { data: scope } = await client.from("app_settings").select("value").eq("key", "card_prices_scope").maybeSingle();
  const current = (scope as any)?.value === PRICE_SCOPE;
  if (current && updatedAt && Date.now() - Date.parse(updatedAt) < 24 * 3600_000) return false;
  const { data } = await client.from("app_settings").select("value").eq("key", "card_prices_refresh_started").maybeSingle();
  const started = data ? Date.parse((data as any).value) : 0;
  if (Date.now() - started < 10 * 60_000) return false;
  await client.from("app_settings").upsert({ key: "card_prices_refresh_started", value: new Date().toISOString(), updated_at: new Date().toISOString() });
  return true;
}
