"use client";

import { useActionState } from "react";
import type { Raffle } from "@/lib/raffles";
import { saveRaffleAction } from "./actions";

type Props = {
  raffle: Raffle | null;
  times: { startsAt: string; endsAt: string };
  products: { id: string; name: string }[];
};

export function RaffleForm({ raffle, times, products }: Props) {
  const [state, action, pending] = useActionState(saveRaffleAction.bind(null, raffle?.id ?? null), null);
  const locked = raffle?.status === "drawn";
  return (
    <form action={action} className="card grid gap-5 p-6 md:grid-cols-2">
      {locked && <p className="text-sm text-muted md:col-span-2">This raffle has been drawn and can no longer be edited.</p>}
      <label className="label md:col-span-2">
        Prize from your stock (optional: fills in the photo and value)
        <select name="productId" defaultValue="" className="field">
          <option value="">Not from stock / keep current</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </label>
      <label className="label md:col-span-2">
        Prize name
        <input name="title" required defaultValue={raffle?.title} placeholder="e.g. Prismatic Evolutions Elite Trainer Box" className="field" />
      </label>
      <label className="label md:col-span-2">
        Description
        <textarea name="description" rows={3} defaultValue={raffle?.description} className="field h-auto py-2" />
      </label>
      <label className="label">
        Entries open (SAST)
        <input name="startsAt" type="datetime-local" required defaultValue={times.startsAt} className="field" />
      </label>
      <label className="label">
        Entries close (SAST)
        <input name="endsAt" type="datetime-local" required defaultValue={times.endsAt} className="field" />
      </label>
      <label className="label">
        Prize value (Rand, optional)
        <input name="prizeValue" inputMode="decimal" defaultValue={raffle && raffle.prizeValueCents ? String(raffle.prizeValueCents / 100) : ""} className="field" />
      </label>
      <label className="label">
        Photo URL (optional)
        <input name="imageUrl" defaultValue={raffle?.imageUrl ?? ""} placeholder="/products/... or https://..." className="field" />
      </label>
      <label className="label">
        Status
        <select name="status" defaultValue={raffle?.status === "cancelled" ? "cancelled" : "scheduled"} className="field">
          <option value="scheduled">Active</option>
          <option value="cancelled">Cancelled (hidden)</option>
        </select>
      </label>
      {state?.error && <p role="alert" className="text-sm text-danger md:col-span-2">{state.error}</p>}
      <button type="submit" disabled={pending || locked} className="btn-gold md:col-span-2">
        {pending ? "Saving…" : "Save raffle"}
      </button>
    </form>
  );
}
