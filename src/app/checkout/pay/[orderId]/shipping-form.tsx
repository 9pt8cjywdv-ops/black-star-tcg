"use client";

import { useActionState, useState } from "react";
import { AddressFields } from "@/components/address-fields";
import { saveOrderShipping } from "../../actions";

export function ShippingForm({ orderId, defaultName }: { orderId: string; defaultName: string }) {
  const [state, action, pending] = useActionState(saveOrderShipping.bind(null, orderId), null);
  const [method, setMethod] = useState<"courier" | "collection">("courier");
  return (
    <form action={action} className="card flex flex-col gap-4 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label">
          Full name
          <input name="customerName" required defaultValue={defaultName} autoComplete="name" className="field" />
        </label>
        <label className="label">
          Mobile number
          <input name="phone" type="tel" required autoComplete="tel" placeholder="082 123 4567" className="field" />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["courier", "collection"] as const).map((m) => (
          <label key={m} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 ${method === m ? "border-gold" : "border-line"}`}>
            <input type="radio" name="shippingMethod" value={m} checked={method === m} onChange={() => setMethod(m)} className="accent-gold" />
            <span className="font-semibold">{m === "courier" ? "Door-to-door courier" : "Collection point"}</span>
          </label>
        ))}
      </div>
      {method === "courier" && <AddressFields />}
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-gold h-12">
        {pending ? "Saving…" : "Continue to payment"}
      </button>
    </form>
  );
}
