import "server-only";
import { isSupabaseConfigured } from "./config";
import { emailBackInStock } from "./email";
import { createServiceClient } from "./supabase/server";
import { StoreError } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back untyped from PostgREST */

const db = () => {
  if (!isSupabaseConfigured) throw new StoreError("This needs the live database");
  return createServiceClient();
};

export async function addStockAlert(productId: string, email: string) {
  const { error } = await db().from("stock_alerts").upsert(
    { product_id: productId, email: email.toLowerCase(), notified_at: null },
    { onConflict: "product_id,email" },
  );
  if (error) throw new Error(error.message);
}

/** Emails everyone waiting for this product, if it's in stock. Returns how many were told. */
export async function sendBackInStock(productId: string): Promise<number> {
  const client = db();
  const { data: product } = await client.from("products").select("name, slug, stock, is_active").eq("id", productId).maybeSingle();
  if (!product || !(product as any).is_active || (product as any).stock < 1) return 0;
  const { data: alerts } = await client.from("stock_alerts").select("id, email").eq("product_id", productId).is("notified_at", null);
  let sent = 0;
  for (const a of (alerts ?? []) as any[]) {
    if (await emailBackInStock(a.email, (product as any).name, (product as any).slug, a.id)) {
      await client.from("stock_alerts").update({ notified_at: new Date().toISOString() }).eq("id", a.id);
      sent++;
    }
  }
  return sent;
}

export async function subscribe(email: string) {
  const client = db();
  const { error } = await client
    .from("subscribers")
    .upsert({ email: email.toLowerCase(), unsubscribed_at: null }, { onConflict: "email" });
  if (error) throw new Error(error.message);
}

export async function unsubscribe(token: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return false;
  const { data, error } = await db()
    .from("subscribers")
    .update({ unsubscribed_at: new Date().toISOString() })
    .eq("unsubscribe_token", token)
    .select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

export async function listSubscribers(): Promise<{ email: string; createdAt: string; active: boolean; token: string }[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await db().from("subscribers").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: any) => ({ email: r.email, createdAt: r.created_at, active: !r.unsubscribed_at, token: r.unsubscribe_token }));
}

export async function stockAlertCounts(): Promise<Record<string, number>> {
  if (!isSupabaseConfigured) return {};
  const { data } = await db().from("stock_alerts").select("product_id").is("notified_at", null);
  const counts: Record<string, number> = {};
  for (const r of (data ?? []) as any[]) counts[r.product_id] = (counts[r.product_id] ?? 0) + 1;
  return counts;
}
