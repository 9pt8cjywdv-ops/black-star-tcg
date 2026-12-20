"use client";

import { useActionState } from "react";
import type { PackTier } from "@/lib/packs";
import { saveTierAction } from "./actions";

export function TierForm({ tier }: { tier?: PackTier }) {
  const [state, action, pending] = useActionState(saveTierAction.bind(null, tier?.id ?? null), null);
  return (
    <form action={action} className="card grid gap-4 p-6 md:grid-cols-2">
      <label className="label">Name<input name="name" required defaultValue={tier?.name} className="field" placeholder="Gold" /></label>
      <label className="label">Price per pack (R)<input name="price" type="number" min={10} required defaultValue={tier ? tier.priceCents / 100 : 500} className="field" /></label>
      <label className="label md:col-span-2">Description<input name="description" defaultValue={tier?.description} className="field" placeholder="Graded slabs from R300 to R11,000" /></label>
      <label className="label">Sell-back offer (% of card value)<input name="buybackPct" type="number" min={0} max={100} required defaultValue={tier?.buybackPct ?? 85} className="field" /></label>
      <label className="label">Sort order<input name="sortOrder" type="number" defaultValue={tier?.sortOrder ?? 0} className="field" /></label>
      <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={tier?.isActive ?? false} /> Show this pack</label>
      {state?.error && <p role="alert" className="text-sm text-danger md:col-span-2">{state.error}</p>}
      <div className="md:col-span-2"><button type="submit" disabled={pending} className="btn-gold">{pending ? "Saving…" : "Save pack"}</button></div>
    </form>
  );
}
