"use client";

import { useState } from "react";
import { DELIVERY_SERVICES, PROVINCES, type DeliveryService } from "@/lib/validation";

/** Pudo locker or PostNet branch delivery. Names match pickupSchema. */
export function PickupFields() {
  const [service, setService] = useState<DeliveryService>("pudo");
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(DELIVERY_SERVICES) as DeliveryService[]).map((s) => (
          <label
            key={s}
            className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${service === s ? "border-gold" : "border-line"}`}
          >
            <input type="radio" name="service" value={s} checked={service === s} onChange={() => setService(s)} className="accent-gold" />
            <span className="flex flex-col">
              <span className="font-semibold">{DELIVERY_SERVICES[s]}</span>
              <span className="text-sm text-muted">
                {s === "pudo" ? "Collect from a Pudo locker near you" : "Collect from your nearest PostNet branch"}
              </span>
            </span>
          </label>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label sm:col-span-2">
          {service === "pudo" ? "Preferred Pudo locker (name or area)" : "Preferred PostNet branch"}
          <input
            name="line1"
            required
            placeholder={service === "pudo" ? "e.g. Engen Rivonia Road" : "e.g. PostNet Sandton City"}
            className="field"
          />
        </label>
        <label className="label">
          City or town
          <input name="city" required autoComplete="address-level2" className="field" />
        </label>
        <label className="label">
          Province
          <select name="province" required className="field" defaultValue="">
            <option value="" disabled>Choose…</option>
            {PROVINCES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
