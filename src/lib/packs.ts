import "server-only";
import { randomInt } from "node:crypto";
import { isSupabaseConfigured } from "./config";
import { createServiceClient } from "./supabase/server";
import { StoreError } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any -- PostgREST rows */

export type PackTier = {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceCents: number;
  buybackPct: number;
  isActive: boolean;
  sortOrder: number;
};

export type PoolCard = {
  productId: string;
  name: string;
  imageUrl: string | null;
  valueCents: number;
  stock: number;
  type: string;
  weight: number;
  /** Chance of pulling this card right now, 0–1 (0 when out of stock). */
  chance: number;
};

export type OpeningStatus = "unopened" | "opened" | "claimed" | "buyback_requested" | "bought_back" | "refunded";
export const OPENING_STATUS: Record<OpeningStatus, string> = {
  unopened: "Unopened",
  opened: "In your vault",
  claimed: "Shipping to you",
  buyback_requested: "Sell-back requested",
  bought_back: "Sold back",
  refunded: "Refunded",
};

export type Opening = {
  id: string;
  tierId: string;
  tierName: string;
  userId: string;
  orderId: string;
  status: OpeningStatus;
  productId: string | null;
  cardName: string | null;
  cardImage: string | null;
  valueCents: number | null;
  buybackCents: number | null;
  claimOrderId: string | null;
  createdAt: string;
  openedAt: string | null;
  email?: string;
};

const db = () => {
  if (!isSupabaseConfigured) throw new StoreError("Digital packs need the live database");
  return createServiceClient();
};

const toTier = (r: any): PackTier => ({
  id: r.id, slug: r.slug, name: r.name, description: r.description, priceCents: r.price_cents,
  buybackPct: r.buyback_pct, isActive: r.is_active, sortOrder: r.sort_order,
});

const toOpening = (r: any): Opening => ({
  id: r.id, tierId: r.tier_id, tierName: r.pack_tiers?.name ?? "", userId: r.user_id, orderId: r.order_id,
  status: r.status, productId: r.product_id, cardName: r.card_name, cardImage: r.card_image,
  valueCents: r.value_cents, buybackCents: r.buyback_cents, claimOrderId: r.claim_order_id,
  createdAt: r.created_at, openedAt: r.opened_at,
});

/* ----------------------------------------------------------------- switch */

export async function packsLive(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { data } = await db().from("app_settings").select("value").eq("key", "packs_live").maybeSingle();
  return data?.value === "true";
}

export async function setPacksLive(on: boolean) {
  const { error } = await db()
    .from("app_settings")
    .upsert({ key: "packs_live", value: on ? "true" : "false", updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

/* ----------------------------------------------------------------- tiers and pools */

export async function listTiers(opts: { includeInactive?: boolean } = {}): Promise<PackTier[]> {
  if (!isSupabaseConfigured) return [];
  let q = db().from("pack_tiers").select("*").order("sort_order").order("price_cents");
  if (!opts.includeInactive) q = q.eq("is_active", true);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []).map(toTier);
}

export async function getTier(idOrSlug: string): Promise<PackTier | null> {
  const col = /^[0-9a-f-]{36}$/i.test(idOrSlug) ? "id" : "slug";
  const { data } = await db().from("pack_tiers").select("*").eq(col, idOrSlug).maybeSingle();
  return data ? toTier(data) : null;
}

export async function saveTier(t: Omit<PackTier, "id"> & { id?: string }) {
  const row = {
    slug: t.slug, name: t.name, description: t.description, price_cents: t.priceCents,
    buyback_pct: t.buybackPct, is_active: t.isActive, sort_order: t.sortOrder,
  };
  const q = t.id ? db().from("pack_tiers").update(row).eq("id", t.id) : db().from("pack_tiers").insert(row);
  const { data, error } = await q.select("*").single();
  if (error) throw new StoreError(error.code === "23505" ? "Another pack already uses that web address" : error.message);
  return toTier(data);
}

export async function getPool(tierId: string): Promise<PoolCard[]> {
  const { data, error } = await db()
    .from("pack_pool")
    .select("weight, products(id, name, image_url, price_cents, stock, type, is_active)")
    .eq("tier_id", tierId);
  if (error) throw new Error(error.message);
  const rows = (data ?? []).filter((r: any) => r.products);
  const live = rows.filter((r: any) => r.products.is_active && r.products.stock > 0);
  const total = live.reduce((n: number, r: any) => n + r.weight, 0);
  return rows
    .map((r: any) => {
      const p = r.products;
      const inPlay = p.is_active && p.stock > 0;
      return {
        productId: p.id, name: p.name, imageUrl: p.image_url, valueCents: p.price_cents, stock: p.stock,
        type: p.type, weight: r.weight, chance: inPlay && total ? r.weight / total : 0,
      };
    })
    .sort((a, b) => b.valueCents - a.valueCents);
}

export async function setPoolCard(tierId: string, productId: string, weight: number) {
  const { error } = await db().from("pack_pool").upsert({ tier_id: tierId, product_id: productId, weight });
  if (error) throw new Error(error.message);
}

export async function removePoolCard(tierId: string, productId: string) {
  const { error } = await db().from("pack_pool").delete().eq("tier_id", tierId).eq("product_id", productId);
  if (error) throw new Error(error.message);
}

export async function tierCapacity(tierId: string): Promise<number> {
  const { data, error } = await db().rpc("pack_tier_capacity", { p_tier_id: tierId });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

/** Average card value per pack at current odds. */
export const expectedValue = (pool: PoolCard[]) => Math.round(pool.reduce((n, c) => n + c.chance * c.valueCents, 0));

/* ----------------------------------------------------------------- buying, ripping, after */

export async function createPackOrder(opts: {
  tier: PackTier; quantity: number; userId: string; email: string; name: string; phone: string;
}) {
  const client = db();
  const subtotal = opts.tier.priceCents * opts.quantity;
  const { data: order, error } = await client
    .from("orders")
    .insert({
      user_id: opts.userId, email: opts.email, customer_name: opts.name, phone: opts.phone, source: "pack",
      // Nothing to ship yet: cards ship later, when the buyer asks for them.
      shipping_method: "collection", subtotal_cents: subtotal, shipping_cents: 0, total_cents: subtotal,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const { error: e2 } = await client.from("order_items").insert({
    order_id: order.id, pack_tier_id: opts.tier.id, name: `Digital pack: ${opts.tier.name}`,
    unit_price_cents: opts.tier.priceCents, quantity: opts.quantity,
  });
  if (e2) throw new Error(e2.message);
  return order.id as string;
}

export async function listOpenings(filter: { userId?: string; status?: OpeningStatus } = {}): Promise<Opening[]> {
  if (!isSupabaseConfigured) return [];
  let q = db().from("pack_openings").select("*, pack_tiers(name)").order("created_at", { ascending: false }).limit(500);
  if (filter.userId) q = q.eq("user_id", filter.userId);
  if (filter.status) q = q.eq("status", filter.status);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []).map(toOpening);
}

export async function getOpening(id: string): Promise<Opening | null> {
  const { data } = await db().from("pack_openings").select("*, pack_tiers(name)").eq("id", id).maybeSingle();
  return data ? toOpening(data) : null;
}

export async function openPack(openingId: string, userId: string): Promise<Opening> {
  const { error } = await db().rpc("open_pack", { p_opening_id: openingId, p_user_id: userId, p_roll: randomInt(0, 1_000_000_000) });
  if (error) throw new StoreError(error.message);
  return (await getOpening(openingId))!;
}

/** Creates a shipping order for a won card. The buyer then picks a locker and pays shipping. */
export async function claimCard(openingId: string, user: { id: string; email: string; name: string; phone: string }) {
  const o = await getOpening(openingId);
  if (!o || o.userId !== user.id) throw new StoreError("Card not found");
  if (o.claimOrderId) return o.claimOrderId;
  if (o.status !== "opened") throw new StoreError("This card can't be shipped");
  const client = db();
  const { data: order, error } = await client
    .from("orders")
    .insert({ user_id: user.id, email: user.email, customer_name: user.name, phone: user.phone, source: "pack", subtotal_cents: 0, shipping_cents: 0, total_cents: 0 })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await client.from("order_items").insert({
    order_id: order.id, name: `${o.cardName} (won in a ${o.tierName} pack)`, image_url: o.cardImage, unit_price_cents: 0, quantity: 1,
  });
  const { error: e2 } = await client.from("pack_openings").update({ claim_order_id: order.id }).eq("id", openingId).eq("status", "opened");
  if (e2) throw new Error(e2.message);
  return order.id as string;
}

export async function requestBuyback(openingId: string, userId: string) {
  const { data, error } = await db()
    .from("pack_openings")
    .update({ status: "buyback_requested" })
    .eq("id", openingId)
    .eq("user_id", userId)
    .eq("status", "opened")
    .is("claim_order_id", null)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new StoreError("This card can't be sold back");
}

/** Admin: after paying the buyer, put the card back into stock. */
export async function completeBuyback(openingId: string) {
  const client = db();
  const o = await getOpening(openingId);
  if (!o || o.status !== "buyback_requested") throw new StoreError("No sell-back to complete");
  const { error } = await client.from("pack_openings").update({ status: "bought_back" }).eq("id", openingId).eq("status", "buyback_requested");
  if (error) throw new Error(error.message);
  if (o.productId) {
    const { data: p } = await client.from("products").select("stock").eq("id", o.productId).single();
    await client.from("products").update({ stock: (p?.stock ?? 0) + 1 }).eq("id", o.productId);
  }
}
