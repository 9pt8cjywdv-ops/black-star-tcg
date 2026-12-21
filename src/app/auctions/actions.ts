"use server";

import { getCurrentUser } from "@/lib/auth";
import { buildLotView, type LotView } from "@/lib/lot-view";
import { SHOP_CLOSED_MESSAGE, shopIsOpen } from "@/lib/opening";
import { getStore } from "@/lib/store";
import { StoreError } from "@/lib/types";

export type BidResult = { ok: true; view: LotView } | { ok: false; error: string; view?: LotView };

export async function placeBidAction(lotId: string, amountCents: number): Promise<BidResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in to bid" };
  if (!shopIsOpen() && !user.isAdmin) return { ok: false, error: SHOP_CLOSED_MESSAGE };
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > 100_000_000_00) {
    return { ok: false, error: "Enter a valid bid amount" };
  }
  const store = getStore();
  try {
    const lot = await store.placeBid(user.id, lotId, amountCents);
    return { ok: true, view: await buildLotView(lot, user.id) };
  } catch (e) {
    if (e instanceof StoreError) {
      const lot = await store.getLot(lotId);
      return { ok: false, error: e.message, view: lot ? await buildLotView(lot, user.id) : undefined };
    }
    console.error("placeBid failed", e);
    return { ok: false, error: "Your bid didn't go through. Please try again." };
  }
}
