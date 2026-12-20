import "server-only";
import { isSupabaseConfigured } from "./config";
import { createServiceClient } from "./supabase/server";
import { StoreError } from "./types";

export type SellStatus = "new" | "replied" | "bought" | "declined";
export const SELL_STATUSES: Record<SellStatus, string> = { new: "New", replied: "Replied", bought: "Bought", declined: "Declined" };
export const SELL_WANTS = { cash: "Cash (EFT)", credit: "Store credit", either: "Either" } as const;

export type SellRequest = {
  id: string;
  name: string;
  email: string;
  phone: string;
  wants: keyof typeof SELL_WANTS;
  cards: string;
  photoUrls: string[];
  status: SellStatus;
  createdAt: string;
};

const db = () => {
  if (!isSupabaseConfigured) throw new StoreError("This needs the live database");
  return createServiceClient();
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const fromRow = (r: any): SellRequest => ({
  id: r.id, name: r.name, email: r.email, phone: r.phone, wants: r.wants, cards: r.cards,
  photoUrls: r.photo_urls ?? [], status: r.status, createdAt: r.created_at,
});

export async function uploadSellPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new StoreError("Photos must be image files");
  if (file.size > 5 * 1024 * 1024) throw new StoreError("Each photo must be under 5 MB");
  const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `sell/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const client = db();
  const { error } = await client.storage.from("product-images").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new StoreError(`Photo upload failed: ${error.message}`);
  return client.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}

export async function createSellRequest(r: Omit<SellRequest, "id" | "status" | "createdAt">) {
  const { data, error } = await db()
    .from("sell_requests")
    .insert({ name: r.name, email: r.email, phone: r.phone, wants: r.wants, cards: r.cards, photo_urls: r.photoUrls })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return fromRow(data);
}

export async function listSellRequests(): Promise<SellRequest[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await db().from("sell_requests").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) throw new Error(error.message);
  return (data ?? []).map(fromRow);
}

export async function setSellStatus(id: string, status: SellStatus) {
  const { error } = await db().from("sell_requests").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
}
