"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { completeBuyback, removePoolCard, saveTier, setPacksLive, setPoolCard } from "@/lib/packs";
import { slugify } from "@/lib/news";
import { StoreError } from "@/lib/types";

export type TierState = { error?: string } | null;

const tierSchema = z.object({
  name: z.string().trim().min(2, "Give the pack a name").max(60),
  description: z.string().trim().max(500).default(""),
  price: z.coerce.number().int("Whole rand only").min(10, "Packs start at R10").max(100000),
  buybackPct: z.coerce.number().int().min(0).max(100),
  sortOrder: z.coerce.number().int().default(0),
});

export async function saveTierAction(id: string | null, _prev: TierState, form: FormData): Promise<TierState> {
  await requireAdmin();
  const parsed = tierSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  let savedId: string;
  try {
    const t = await saveTier({
      ...(id ? { id } : {}),
      slug: slugify(d.name),
      name: d.name,
      description: d.description,
      priceCents: d.price * 100,
      buybackPct: d.buybackPct,
      isActive: form.get("isActive") === "on",
      sortOrder: d.sortOrder,
    });
    savedId = t.id;
  } catch (e) {
    return { error: e instanceof StoreError ? e.message : "Couldn't save" };
  }
  revalidatePath("/admin/packs");
  revalidatePath("/packs");
  redirect(`/admin/packs/${savedId}`);
}

export async function addPoolCardAction(tierId: string, form: FormData) {
  await requireAdmin();
  const productId = String(form.get("productId") ?? "");
  const weight = Math.max(1, Math.min(100000, Math.floor(Number(form.get("weight") ?? 1)) || 1));
  if (!/^[0-9a-f-]{36}$/i.test(productId)) return;
  await setPoolCard(tierId, productId, weight);
  revalidatePath(`/admin/packs/${tierId}`);
}

export async function removePoolCardAction(tierId: string, productId: string) {
  await requireAdmin();
  await removePoolCard(tierId, productId);
  revalidatePath(`/admin/packs/${tierId}`);
}

export async function setLiveAction(on: boolean) {
  await requireAdmin();
  await setPacksLive(on);
  revalidatePath("/admin/packs");
  revalidatePath("/packs");
}

export async function completeBuybackAction(openingId: string) {
  await requireAdmin();
  await completeBuyback(openingId);
  revalidatePath("/admin/packs");
}
