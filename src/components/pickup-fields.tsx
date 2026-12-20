"use client";

import { useEffect, useState, useTransition } from "react";
import { findPudoLockers } from "@/app/checkout/actions";
import { DELIVERY_SERVICES, PROVINCES, type DeliveryService } from "@/lib/validation";

type LockerOption = { code: string; name: string; address: string };

/**
 * Pudo locker or PostNet branch delivery. Names match pickupSchema.
 * With the Pudo API connected the shopper picks a real locker (by search or their location);
 * otherwise they type it. Calls onChange whenever the choice that affects the price changes.
 */
export function PickupFields({
  onChange,
}: {
  onChange?: (target: { service: DeliveryService; terminalId: string }) => void;
}) {
  const [service, setService] = useState<DeliveryService>("pudo");
  const [online, setOnline] = useState<boolean | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LockerOption[]>([]);
  const [chosen, setChosen] = useState<LockerOption | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();

  useEffect(() => {
    findPudoLockers({}).then((r) => setOnline(r.online));
    onChange?.({ service: "pudo", terminalId: "" });
    // Runs once: later changes are reported by the handlers below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function choose(nextService: DeliveryService, nextLocker: LockerOption | null) {
    setService(nextService);
    setChosen(nextLocker);
    onChange?.({ service: nextService, terminalId: nextService === "pudo" ? (nextLocker?.code ?? "") : "" });
  }

  // Search as the shopper types (debounced).
  useEffect(() => {
    if (!online || service !== "pudo" || query.trim().length < 3) return;
    const t = setTimeout(() => {
      startSearch(async () => {
        const r = await findPudoLockers({ text: query });
        setResults(r.lockers);
        setNote(r.lockers.length ? null : "No lockers found with that name. Try a nearby town or mall (e.g. Centurion), or tap “Use my location”.");
      });
    }, 350);
    return () => clearTimeout(t);
  }, [query, online, service]);

  function useMyLocation() {
    if (!navigator.geolocation) return setNote("Your browser can't share its location. Search instead.");
    setNote("Finding lockers near you…");
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        startSearch(async () => {
          const r = await findPudoLockers({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setResults(r.lockers);
          setNote(r.lockers.length ? "Nearest lockers to you:" : "No lockers found near you.");
        }),
      () => setNote("Location wasn't shared. Search by suburb or town instead."),
      { timeout: 10000 },
    );
  }

  const pickLocker = service === "pudo" && online;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(DELIVERY_SERVICES) as DeliveryService[]).map((s) => (
          <label
            key={s}
            className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${service === s ? "border-gold" : "border-line"}`}
          >
            <input type="radio" name="service" value={s} checked={service === s} onChange={() => choose(s, s === "pudo" ? chosen : null)} className="accent-gold" />
            <span className="flex flex-col">
              <span className="font-semibold">{DELIVERY_SERVICES[s]}</span>
              <span className="text-sm text-muted">
                {s === "pudo" ? "Collect from a Pudo locker near you" : "Collect from your nearest PostNet branch"}
              </span>
            </span>
          </label>
        ))}
      </div>

      {pickLocker ? (
        <div className="flex flex-col gap-3">
          <input type="hidden" name="terminalId" value={chosen?.code ?? ""} />
          <input type="hidden" name="line1" value={chosen ? `${chosen.name}, ${chosen.address}` : ""} />
          {chosen ? (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-gold px-4 py-3">
              <span className="flex flex-col">
                <span className="font-semibold">{chosen.name}</span>
                <span className="text-sm text-muted">{chosen.address}</span>
              </span>
              <button type="button" className="text-sm font-semibold text-gold underline" onClick={() => choose("pudo", null)}>
                Change
              </button>
            </div>
          ) : (
            <>
              <label className="label">
                Find your Pudo locker
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Suburb, town or mall, e.g. Menlyn"
                  className="field"
                  autoComplete="off"
                />
              </label>
              <button type="button" onClick={useMyLocation} className="self-start text-sm font-semibold text-gold underline">
                Use my location
              </button>
              {(note || searching) && <p className="text-sm text-muted">{searching ? "Searching…" : note}</p>}
              {results.length > 0 && (
                <ul className="flex flex-col gap-2" aria-label="Pudo lockers">
                  {results.map((l) => (
                    <li key={l.code}>
                      <button
                        type="button"
                        onClick={() => choose("pudo", l)}
                        className="flex w-full flex-col rounded-xl border border-line px-4 py-3 text-left hover:border-gold"
                      >
                        <span className="font-semibold">{l.name}</span>
                        <span className="text-sm text-muted">{l.address}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      ) : (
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
      )}
    </div>
  );
}
