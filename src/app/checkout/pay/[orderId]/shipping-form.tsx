"use client";

import { useActionState } from "react";
import { AddressFields } from "@/components/address-fields";
import { saveOrderShipping } from "../../actions";

export function ShippingForm({ orderId, defaultName }: { orderId: string; defaultName: string }) {
  const [state, action, pending] = useActionState(saveOrderShipping.bind(null, orderId), null);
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
      <input type="hidden" name="shippingMethod" value="courier" />
      <p className="text-sm text-soft">
        Ships door-to-door with The Courier Guy. We&apos;ll email you the courier cost for your address separately.
      </p>
      <AddressFields />
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-gold h-12">
        {pending ? "Saving…" : "Continue to payment"}
      </button>
    </form>
  );
}
