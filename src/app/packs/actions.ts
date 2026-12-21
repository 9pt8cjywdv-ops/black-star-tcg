"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { formatZar } from "@/lib/money";
import { claimCard, createPackOrder, getTier, openPack, packsLive, requestBuyback, tierCapacity, type Opening } from "@/lib/packs";
import { shopIsOpen } from "@/lib/opening";
import { StoreError } from "@/lib/types";

export type BuyState = { error?: string } | null;

async function allowed() {
  const user = await getCurrentUser();
  if (!user) return { user: null, ok: false };
  return { user, ok: user.isAdmin || (shopIsOpen() && (await packsLive())) };
}

export async function buyPackAction(tierId: string, _prev: BuyState, form: FormData): Promise<BuyState> {
  const { user, ok } = await allowed();
  if (!user) redirect(`/login?next=/packs`);
  if (!ok) return { error: "Digital packs aren't open yet" };
  const tier = await getTier(tierId);
  if (!tier || !tier.isActive) return { error: "That pack isn't available" };
  const quantity = Math.floor(Number(form.get("quantity") ?? 1));
  if (!(quantity >= 1 && quantity <= 10)) return { error: "Choose 1 to 10 packs" };
  const phone = String(form.get("phone") ?? "").trim();
  if (!/^(\+27|0)[0-9 ]{9,12}$/.test(phone)) return { error: "Enter a South African phone number, e.g. 082 123 4567" };
  if (form.get("age") !== "on") return { error: "Please confirm you're 18 or older" };
  const capacity = await tierCapacity(tier.id);
  if (capacity < quantity) return { error: capacity ? `Only ${capacity} ${tier.name} packs left` : `${tier.name} packs are sold out` };
  let orderId: string;
  try {
    orderId = await createPackOrder({ tier, quantity, userId: user.id, email: user.email, name: user.name || user.email, phone });
  } catch (e) {
    return { error: e instanceof StoreError ? e.message : "Couldn't start your order. Please try again." };
  }
  redirect(`/checkout/pay/${orderId}`);
}

export type RipResult = { ok: true; card: Opening; value: string } | { ok: false; error: string };

export async function ripPackAction(openingId: string): Promise<RipResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again" };
  try {
    const card = await openPack(openingId, user.id);
    revalidatePath("/packs/mine");
    return { ok: true, card, value: formatZar(card.valueCents ?? 0) };
  } catch (e) {
    return { ok: false, error: e instanceof StoreError ? e.message : "Something went wrong. Your pack is still unopened." };
  }
}

export async function shipCardAction(openingId: string, form: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/packs/mine");
  const phone = String(form.get("phone") ?? "");
  const orderId = await claimCard(openingId, { id: user.id, email: user.email, name: user.name, phone });
  redirect(`/checkout/pay/${orderId}`);
}

export async function sellBackAction(openingId: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/packs/mine");
  await requestBuyback(openingId, user.id);
  revalidatePath("/packs/mine");
}
