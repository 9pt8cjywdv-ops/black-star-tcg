"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { issueAndEmail } from "@/lib/s18a";
import { StoreError } from "@/lib/types";

export type IssueState = { ok?: string; error?: string } | null;

export async function issueCertificateAction(orderId: string): Promise<IssueState> {
  await requireAdmin();
  try {
    const { receiptNumber, emailed } = await issueAndEmail(orderId);
    revalidatePath("/admin/donations");
    return { ok: emailed ? `${receiptNumber} emailed` : `${receiptNumber} issued. Email isn't set up yet, so open it and send it yourself.` };
  } catch (e) {
    return { error: e instanceof StoreError ? e.message : "Couldn't issue the certificate" };
  }
}
