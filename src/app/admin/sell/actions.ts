"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { setSellStatus, SELL_STATUSES, type SellStatus } from "@/lib/sell";

export async function setSellStatusAction(id: string, form: FormData) {
  await requireAdmin();
  const status = String(form.get("status"));
  if (!(status in SELL_STATUSES)) return;
  await setSellStatus(id, status as SellStatus);
  revalidatePath("/admin/sell");
}
