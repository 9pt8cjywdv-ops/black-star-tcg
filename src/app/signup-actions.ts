"use server";

import { z } from "zod";
import { addStockAlert, subscribe } from "@/lib/signups";
import { StoreError } from "@/lib/types";

export type SignupState = { ok?: boolean; error?: string } | null;

const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(200);

export async function stockAlertAction(productId: string, _prev: SignupState, form: FormData): Promise<SignupState> {
  // Bots fill every field; people don't see this one.
  if (form.get("website")) return { ok: true };
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await addStockAlert(productId, parsed.data);
    return { ok: true };
  } catch (e) {
    return { error: e instanceof StoreError ? e.message : "Something went wrong. Please try again." };
  }
}

export async function newsletterAction(_prev: SignupState, form: FormData): Promise<SignupState> {
  if (form.get("website")) return { ok: true };
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await subscribe(parsed.data);
    return { ok: true };
  } catch (e) {
    return { error: e instanceof StoreError ? e.message : "Something went wrong. Please try again." };
  }
}
