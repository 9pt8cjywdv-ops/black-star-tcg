"use client";

import { useActionState } from "react";
import { STATUS_LABELS } from "@/components/order-summary";
import type { OrderStatus } from "@/lib/types";
import { updateOrderAction } from "../actions";

type Props = { order: { id: string; status: OrderStatus; trackingNumber: string | null; fulfilmentNote: string | null } };

export function OrderEditor({ order }: Props) {
  const [state, action, pending] = useActionState(updateOrderAction.bind(null, order.id), null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="label">
        Status
        <select name="status" defaultValue={order.status} className="field">
          {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
      </label>
      <label className="label">
        Tracking number
        <input name="trackingNumber" defaultValue={order.trackingNumber ?? ""} className="field" />
      </label>
      <label className="label">
        Note
        <input name="fulfilmentNote" defaultValue={order.fulfilmentNote ?? ""} className="field" />
      </label>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.saved && <p role="status" className="text-sm text-cyan">Saved.</p>}
      <button type="submit" disabled={pending} className="btn-gold">{pending ? "Saving…" : "Save order"}</button>
    </form>
  );
}
