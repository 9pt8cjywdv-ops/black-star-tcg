"use client";

import { useActionState } from "react";
import type { Lot } from "@/lib/types";
import { saveLotAction } from "../actions";

type Props = { lot: Lot | null; defaults: { startsAt: string; endsAt: string; nextLotNumber: number }; allowUpload: boolean; times: { startsAt: string; endsAt: string } | null };

export function LotForm({ lot, defaults, allowUpload, times }: Props) {
  const [state, action, pending] = useActionState(saveLotAction.bind(null, lot?.id ?? null), null);
  const locked = lot?.status === "settled";
  return (
    <form action={action} className="card grid gap-5 p-6 md:grid-cols-2">
      {locked && <p className="text-sm text-muted md:col-span-2">This lot is settled and can no longer be edited.</p>}
      <label className="label">
        Lot number
        <input name="lotNumber" type="number" min={1} required defaultValue={lot?.lotNumber ?? defaults.nextLotNumber} className="field" />
      </label>
      <label className="label">
        Starting bid (Rand){lot && lot.bidCount > 0 ? " — locked, bids are in" : ""}
        <input name="startingBid" required inputMode="decimal" readOnly={Boolean(lot && lot.bidCount > 0)} defaultValue={lot ? String(lot.startingBidCents / 100) : ""} className="field" />
      </label>
      <label className="label md:col-span-2">
        Title
        <input name="title" required defaultValue={lot?.title} className="field" />
      </label>
      <label className="label md:col-span-2">
        Description
        <textarea name="description" rows={3} defaultValue={lot?.description} className="field h-auto py-2" />
      </label>
      <label className="label">
        Bidding opens (SAST)
        <input name="startsAt" type="datetime-local" required defaultValue={times?.startsAt ?? defaults.startsAt} className="field" />
      </label>
      <label className="label">
        Bidding closes (SAST)
        <input name="endsAt" type="datetime-local" required defaultValue={times?.endsAt ?? defaults.endsAt} className="field" />
      </label>
      <label className="label">
        Image URL
        <input name="imageUrl" defaultValue={lot?.imageUrl ?? ""} className="field" />
      </label>
      {allowUpload && (
        <label className="label">
          Or upload a photo
          <input name="photo" type="file" accept="image/*" className="field pt-2" />
        </label>
      )}
      <label className="label">
        Status
        <select name="status" defaultValue={lot?.status === "settled" ? "published" : (lot?.status ?? "draft")} className="field">
          <option value="draft">Draft (hidden)</option>
          <option value="published">Published</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </label>
      {state?.error && <p role="alert" className="text-sm text-danger md:col-span-2">{state.error}</p>}
      <button type="submit" disabled={pending || locked} className="btn-gold md:col-span-2">
        {pending ? "Saving…" : "Save lot"}
      </button>
    </form>
  );
}
