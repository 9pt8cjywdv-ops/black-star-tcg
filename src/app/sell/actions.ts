"use server";

import { z } from "zod";
import { BUSINESS } from "@/lib/business";
import { button, esc, layout, p, sendEmail, site } from "@/lib/email";
import { createSellRequest, uploadSellPhoto } from "@/lib/sell";
import { StoreError } from "@/lib/types";

export type SellState = { ok?: boolean; error?: string } | null;

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  phone: z.string().trim().max(30).default(""),
  wants: z.enum(["cash", "credit", "either"]).default("either"),
  cards: z.string().trim().min(10, "Tell us which cards you'd like to sell").max(5000),
});

export async function sellAction(_prev: SellState, form: FormData): Promise<SellState> {
  if (form.get("website")) return { ok: true };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 6);
  try {
    const photoUrls: string[] = [];
    for (const f of files) photoUrls.push(await uploadSellPhoto(f));
    const req = await createSellRequest({ ...parsed.data, photoUrls });
    const d = parsed.data;
    await sendEmail({
      key: `sell:${req.id}`,
      to: BUSINESS.email,
      replyTo: d.email,
      subject: `Sell request from ${d.name}`,
      html: layout(`New sell request from ${d.name}`, [
        p(`${esc(d.email)} · ${esc(d.phone || "no phone")} · wants ${esc(d.wants)}`),
        p(esc(d.cards).replace(/\n/g, "<br>")),
        photoUrls.map((u) => `<a href="${u}"><img src="${u}" width="160" style="margin:0 8px 8px 0;border-radius:6px"></a>`).join(""),
        button(site("/admin/sell"), "Open sell requests"),
      ].join("")),
    });
    return { ok: true };
  } catch (e) {
    return { error: e instanceof StoreError ? e.message : "Something went wrong. Please try again, or email us." };
  }
}
