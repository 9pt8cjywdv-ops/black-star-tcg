"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { parseZarToCents } from "@/lib/money";
import { emailRaffleWinner } from "@/lib/email";
import { drawRaffle, getRaffle, listRaffleEntries, saveRaffle } from "@/lib/raffles";
import { sastInputToIso } from "@/lib/sast";
import { getStore } from "@/lib/store";
import { StoreError } from "@/lib/types";
import { firstIssue } from "@/lib/validation";

export type RaffleFormState = { error?: string } | null;

const schema = z.object({
  title: z.string().trim().min(3, "Enter the prize name").max(160),
  description: z.string().trim().max(4000),
  productId: z.string().trim().optional().default(""),
  imageUrl: z.string().trim().max(500),
  prizeValue: z.string().trim(),
  startsAt: z.string().transform((v, ctx) => sastInputToIso(v) ?? (ctx.addIssue({ code: "custom", message: "Enter when entries open" }), z.NEVER)),
  endsAt: z.string().transform((v, ctx) => sastInputToIso(v) ?? (ctx.addIssue({ code: "custom", message: "Enter when entries close" }), z.NEVER)),
  status: z.enum(["scheduled", "cancelled"]),
});

export async function saveRaffleAction(id: string | null, _prev: RaffleFormState, form: FormData): Promise<RaffleFormState> {
  await requireAdmin();
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const d = parsed.data;
  if (Date.parse(d.endsAt) <= Date.parse(d.startsAt)) return { error: "Entries must close after they open" };

  let imageUrl = d.imageUrl || null;
  let prizeValueCents = d.prizeValue ? parseZarToCents(d.prizeValue) : 0;
  if (prizeValueCents === null) return { error: "Prize value: enter an amount in Rand, e.g. 2800" };
  if (d.productId) {
    const product = await getStore().getProductById(d.productId);
    if (product) {
      imageUrl ??= product.imageUrl;
      if (!d.prizeValue) prizeValueCents = product.priceCents;
    }
  }
  try {
    await saveRaffle({
      ...(id ? { id } : {}),
      title: d.title,
      description: d.description,
      imageUrl,
      prizeValueCents,
      startsAt: d.startsAt,
      endsAt: d.endsAt,
      status: d.status,
    });
  } catch (e) {
    if (e instanceof StoreError) return { error: e.message };
    throw e;
  }
  revalidatePath("/raffle");
  redirect("/admin/raffles");
}

export async function drawRaffleAction(id: string): Promise<{ message: string; ok: boolean }> {
  await requireAdmin();
  try {
    const { ticket, total } = await drawRaffle(id);
    const winner = (await listRaffleEntries(id)).find((e) => ticket >= e.firstTicket && ticket <= e.lastTicket);
    const raffle = await getRaffle(id);
    if (winner && raffle) await emailRaffleWinner(winner.email, winner.customerName, raffle.title, id);
    revalidatePath("/raffle");
    revalidatePath(`/admin/raffles/${id}`);
    return {
      ok: true,
      message: `Ticket ${ticket} of ${total} drawn: ${winner?.customerName ?? "?"} (${winner?.email ?? ""}, order ${winner?.orderNumber ?? "-"}).`,
    };
  } catch (e) {
    if (e instanceof StoreError) return { ok: false, message: e.message };
    throw e;
  }
}
