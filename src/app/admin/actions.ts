"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { GAMES, PRODUCT_TYPES } from "@/lib/catalog";
import { isSupabaseConfigured } from "@/lib/config";
import { parseZarToCents } from "@/lib/money";
import { sastInputToIso } from "@/lib/sast";
import { settleEndedLots } from "@/lib/settle";
import { getStore } from "@/lib/store";
import { createServiceClient } from "@/lib/supabase/server";
import { StoreError, type OrderStatus } from "@/lib/types";
import { firstIssue } from "@/lib/validation";

export type FormState = { error?: string; saved?: boolean } | null;

const money = (label: string) =>
  z.string().trim().transform((v, ctx) => {
    const cents = parseZarToCents(v);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: `${label}: enter an amount in Rand, e.g. 3999` });
      return z.NEVER;
    }
    return cents;
  });

const optionalMoney = (label: string) =>
  z.string().trim().transform((v, ctx) => {
    if (v === "") return null;
    const cents = parseZarToCents(v);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: `${label}: enter an amount in Rand, e.g. 3999` });
      return z.NEVER;
    }
    return cents;
  });

const productSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(200),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "URL slug: lowercase letters, numbers and dashes only"),
  description: z.string().trim().max(4000),
  game: z.enum(Object.keys(GAMES) as [keyof typeof GAMES]),
  type: z.enum(Object.keys(PRODUCT_TYPES) as [keyof typeof PRODUCT_TYPES]),
  language: z.string().trim().min(2).max(40),
  setName: z.string().trim().max(120).transform((v) => v || null),
  imageUrl: z.string().trim().max(500).transform((v) => v || null),
  price: money("Price"),
  compareAt: optionalMoney("Was price"),
  stock: z.coerce.number().int("Stock must be a whole number").min(0).max(100_000),
  releaseDate: z
    .string()
    .trim()
    .transform((v) => v || null)
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Release date must be a date"),
  stockNote: z.string().trim().max(60).transform((v) => v || null),
  sortOrder: z.coerce.number().int().min(-10_000).max(10_000),
});

async function uploadImage(file: File, slug: string): Promise<string> {
  if (!file.type.startsWith("image/")) throw new StoreError("The photo must be an image file");
  if (file.size > 5 * 1024 * 1024) throw new StoreError("The photo must be under 5 MB");
  if (!isSupabaseConfigured) throw new StoreError("Photo uploads need Supabase. In demo mode, paste an image URL instead.");
  const ext = (file.name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const path = `${slug}-${Date.now()}.${ext}`;
  const db = createServiceClient();
  const { error } = await db.storage.from("product-images").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new StoreError(`Upload failed: ${error.message}`);
  return db.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}

export async function saveProductAction(id: string | null, _prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = productSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const d = parsed.data;
  try {
    let imageUrl = d.imageUrl;
    const file = form.get("photo");
    if (file instanceof File && file.size > 0) imageUrl = await uploadImage(file, d.slug);
    const saved = await getStore().saveProduct({
      ...(id ? { id } : {}),
      name: d.name,
      slug: d.slug,
      description: d.description,
      game: d.game,
      type: d.type,
      language: d.language,
      setName: d.setName,
      imageUrl,
      priceCents: d.price,
      compareAtCents: d.compareAt,
      stock: d.stock,
      isPreorder: form.get("isPreorder") === "on",
      releaseDate: d.releaseDate,
      stockNote: d.stockNote,
      isFeatured: form.get("isFeatured") === "on",
      isActive: form.get("isActive") === "on",
      sortOrder: d.sortOrder,
    });
    if (saved.stock > 0 && isSupabaseConfigured) {
      // Tell anyone who asked to be notified that it's back.
      await import("@/lib/signups").then((m) => m.sendBackInStock(saved.id)).catch((e) => console.error("Back-in-stock emails failed", e));
    }
  } catch (e) {
    if (e instanceof StoreError) return { error: e.message };
    throw e;
  }
  updateTag("products");
  redirect("/admin/products");
}

const ORDER_STATUSES: OrderStatus[] = ["pending_payment", "paid", "fulfilled", "cancelled", "refunded"];

export async function updateOrderAction(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const status = String(form.get("status") ?? "");
  if (!ORDER_STATUSES.includes(status as OrderStatus)) return { error: "Choose a status" };
  const tracking = String(form.get("trackingNumber") ?? "").trim().slice(0, 80);
  const note = String(form.get("fulfilmentNote") ?? "").trim().slice(0, 1000);
  const store = getStore();
  const current = await store.getOrder(id);
  if (!current) return { error: "Order not found" };
  if (status === "paid" && current.status === "pending_payment") {
    // Manual EFT etc.: goes through the same path as a gateway payment, so stock is taken.
    await store.markOrderPaid(id, "manual", `ADMIN-${Date.now()}`);
    updateTag("products");
  }
  await store.updateOrderAdmin(id, {
    status: status as OrderStatus,
    trackingNumber: tracking || null,
    fulfilmentNote: note || null,
  });
  updateTag("orders");
  return { saved: true };
}

const lotSchema = z.object({
  lotNumber: z.coerce.number().int().min(1, "Lot number must be 1 or more").max(1_000_000),
  title: z.string().trim().min(2, "Enter a title").max(200),
  description: z.string().trim().max(4000),
  imageUrl: z.string().trim().max(500).transform((v) => v || null),
  startingBid: money("Starting bid"),
  startsAt: z.string().transform((v, ctx) => sastInputToIso(v) ?? (ctx.addIssue({ code: "custom", message: "Enter when bidding opens" }), z.NEVER)),
  endsAt: z.string().transform((v, ctx) => sastInputToIso(v) ?? (ctx.addIssue({ code: "custom", message: "Enter when bidding closes" }), z.NEVER)),
  status: z.enum(["draft", "published", "cancelled"]),
});

export async function saveLotAction(id: string | null, _prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = lotSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const d = parsed.data;
  if (d.startingBid < 100) return { error: "Starting bid must be at least R1" };
  const store = getStore();
  if (id) {
    const existing = await store.getLot(id);
    if (existing?.status === "settled") return { error: "This lot is settled and can't be changed" };
    if (existing && existing.bidCount > 0 && existing.startingBidCents !== d.startingBid) {
      return { error: "The starting bid can't change once bids are in" };
    }
  }
  try {
    let imageUrl = d.imageUrl;
    const file = form.get("photo");
    if (file instanceof File && file.size > 0) imageUrl = await uploadImage(file, `lot-${d.lotNumber}`);
    await store.saveLot({
      ...(id ? { id } : {}),
      lotNumber: d.lotNumber,
      title: d.title,
      description: d.description,
      imageUrl,
      startingBidCents: d.startingBid,
      startsAt: d.startsAt,
      endsAt: d.endsAt,
      status: d.status,
    });
  } catch (e) {
    if (e instanceof StoreError) return { error: e.message };
    throw e;
  }
  redirect("/admin/auctions");
}

export async function settleLotsAction(): Promise<{ message: string }> {
  await requireAdmin();
  const { settled, failed } = await settleEndedLots();
  if (failed.length) return { message: `Settled ${settled.length}; failed: lot ${failed.join(", ")}. Check the logs.` };
  return { message: settled.length ? `Settled lot ${settled.join(", ")}. Winners can now pay from their account.` : "No closed lots to settle." };
}

export async function connectYocoWebhookAction(): Promise<{ message: string; ok: boolean }> {
  await requireAdmin();
  const { registerYocoWebhook, YocoError } = await import("@/lib/payments/yoco");
  try {
    const { url } = await registerYocoWebhook();
    return { ok: true, message: `Connected. Yoco will confirm payments to ${url}.` };
  } catch (e) {
    if (e instanceof YocoError || e instanceof StoreError) return { ok: false, message: e.message };
    console.error("connectYocoWebhook failed", e);
    return { ok: false, message: "Couldn't reach Yoco. Check the secret key and try again." };
  }
}

/** Asks Yoco about every unpaid Yoco order and marks the paid ones. */
export async function recheckYocoOrdersAction(): Promise<{ message: string; ok: boolean }> {
  await requireAdmin();
  const { confirmYocoOrder } = await import("@/lib/payments/yoco");
  const pending = (await getStore().listOrders({ status: "pending_payment" })).filter((o) => o.paymentProvider === "yoco");
  let paid = 0;
  for (const o of pending) {
    if ((await confirmYocoOrder(o)).status === "paid") paid++;
  }
  if (paid) updateTag("products");
  return { ok: true, message: `Checked ${pending.length} unpaid Yoco order${pending.length === 1 ? "" : "s"}; ${paid} now marked paid.` };
}
