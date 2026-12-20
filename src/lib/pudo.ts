import "server-only";
import { distanceKm, ORIGIN, PUDO_FALLBACK_CENTS, type BoxSize } from "./shipping";

/**
 * The Courier Guy's Pudo locker API (https://api-pudo.co.za). Needs PUDO_API_KEY, generated in the
 * Pudo account. Without it, or if Pudo is down, lockers can't be listed and the fallback prices apply.
 */
/** Pudo has served its API from both hosts; the first that answers is remembered. */
const BASES = ["https://api-pudo.co.za/api/v1", "https://api-tcg.co.za/api/v1", "https://api-tcg.co.za"];
let workingBase: string | null = null;
const apiKey = () => (process.env.PUDO_API_KEY || process.env.Pudo_Api_Key || "").trim();

export type Locker = { code: string; name: string; address: string; lat: number; lng: number };

async function pudo(path: string, init?: RequestInit): Promise<unknown> {
  const key = apiKey();
  if (!key) throw new Error("PUDO_API_KEY is not set");
  const failures: string[] = [];
  for (const base of workingBase ? [workingBase] : BASES) {
    const res = await fetch(`${base}${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json", "Content-Type": "application/json" },
    }).catch((e: Error) => {
      failures.push(`${base}: ${e.message}`);
      return null;
    });
    if (!res) continue;
    if (res.ok) {
      workingBase = base;
      return res.json();
    }
    failures.push(`${base}: ${res.status}`);
  }
  throw new Error(`Pudo ${path} failed (${failures.join("; ")})`);
}

let lockerCache: { at: number; lockers: Locker[] } | null = null;

/** Every Pudo locker, cached for 12 hours. Empty when the API can't be reached. */
export async function getLockers(): Promise<Locker[]> {
  if (lockerCache && Date.now() - lockerCache.at < 12 * 3600_000) return lockerCache.lockers;
  try {
    const raw = await pudo("/lockers-data");
    const list = Array.isArray(raw) ? raw : ((raw as { data?: unknown[] })?.data ?? []);
    const lockers = list
      .map((l) => l as Record<string, unknown>)
      .map((l) => ({
        code: String(l.code ?? l.terminal_id ?? ""),
        name: String(l.name ?? ""),
        address: String(l.address ?? ""),
        lat: Number(l.latitude),
        lng: Number(l.longitude),
      }))
      .filter((l) => l.code && Number.isFinite(l.lat) && Number.isFinite(l.lng));
    if (lockers.length) lockerCache = { at: Date.now(), lockers };
    return lockers;
  } catch (e) {
    console.error("Pudo lockers unavailable", e);
    return [];
  }
}

export async function findLocker(code: string): Promise<Locker | null> {
  return (await getLockers()).find((l) => l.code === code) ?? null;
}

/** Lockers matching a search, or nearest to a point. */
export async function searchLockers(q: { text?: string; lat?: number; lng?: number }, limit = 8) {
  const lockers = await getLockers();
  if (q.lat !== undefined && q.lng !== undefined) {
    const here = { lat: q.lat, lng: q.lng };
    return lockers
      .map((l) => ({ ...l, km: distanceKm(here, l) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, limit);
  }
  const words = (q.text ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return lockers
    .filter((l) => words.every((w) => `${l.name} ${l.address} ${l.code}`.toLowerCase().includes(w)))
    .slice(0, limit)
    .map((l) => ({ ...l, km: distanceKm(ORIGIN, l) }));
}

/** The locker parcels are dropped at: PUDO_ORIGIN_TERMINAL, else the locker nearest Midstream. */
export async function originLocker(): Promise<Locker | null> {
  const fixed = (process.env.PUDO_ORIGIN_TERMINAL ?? "").trim();
  if (fixed) return (await findLocker(fixed)) ?? { code: fixed, name: fixed, address: "", lat: ORIGIN.lat, lng: ORIGIN.lng };
  const [nearest] = await searchLockers({ lat: ORIGIN.lat, lng: ORIGIN.lng }, 1);
  return nearest ?? null;
}

type RateRow = { rate?: string | number; service_level?: { code?: string } };

/**
 * Locker-to-locker price (cents, incl. VAT) for each box size from Midstream to the customer's
 * locker. Sizes Pudo doesn't return fall back to PUDO_FALLBACK_CENTS.
 */
export async function lockerRates(toCode: string): Promise<{ cents: Record<BoxSize, number>; live: boolean }> {
  const cents = { ...PUDO_FALLBACK_CENTS };
  let live = false;
  try {
    const from = await originLocker();
    if (!from) return { cents, live };
    const raw = (await pudo("/rates", {
      method: "POST",
      body: JSON.stringify({
        collection_address: { terminal_id: from.code },
        delivery_address: { terminal_id: toCode },
      }),
    })) as { rates?: RateRow[] };
    for (const r of raw.rates ?? []) {
      const m = /^L2L(XS|S|M|L|XL)\b/.exec(r.service_level?.code ?? "");
      const rand = Number(r.rate);
      if (m && Number.isFinite(rand) && rand > 0) {
        cents[m[1] as BoxSize] = Math.round(rand * 100);
        live = true;
      }
    }
  } catch (e) {
    console.error("Pudo rates unavailable", e);
  }
  return { cents, live };
}
