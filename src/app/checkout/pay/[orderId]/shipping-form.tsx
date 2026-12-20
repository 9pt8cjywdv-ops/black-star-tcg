"use client";

import { useActionState } from "react";
import { PickupFields } from "@/components/pickup-fields";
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
        Ships from Midstream, Centurion to a Pudo locker or PostNet branch. Shipping is added on the next step.
      </p>
      <PickupFields />
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-gold h-12">
        {pending ? "Saving…" : "Continue to payment"}
      </button>
    </form>
  );
}
