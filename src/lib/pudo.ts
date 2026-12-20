import "server-only";

/**
 * The Courier Guy's Pudo locker API (https://api-pudo.co.za). Needs PUDO_API_KEY, generated in the
 * Pudo account. Without it, or if Pudo is down, lockers can't be listed and the fallback prices apply.
 */
/**
 * Pudo lockers run on The Courier Guy's ShipLogic platform (api.shiplogic.com). The key is
 * created in portal.thecourierguy.co.za under Integrations → API keys.
 */
/** The Courier Guy's own ShipLogic host first, then ShipLogic's shared host (with and without /v2). */
const BASES = [
  "https://api.portal.thecourierguy.co.za",
  "https://api.portal.thecourierguy.co.za/v2",
  "https://api.shiplogic.com/v2",
  "https://api.shiplogic.com",
];
let workingBase: string | null = null;
const apiKey = () => (process.env.PUDO_API_KEY || process.env.Pudo_Api_Key || "").trim();
/** Parcels are dropped at any Pudo kiosk/locker: K0000 is The Courier Guy's generic drop-off ID. */
const ORIGIN_SET = () => (process.env.PUDO_ORIGIN_TERMINAL || "").trim();
/** Where parcels are dropped off: the Sasol Midstream Ridge Pudo locker. */
const DROP_OFF = { lat: -25.9165, lng: 28.1945, match: /sasol/i };
let originCache: string | null = null;

/** The drop-off locker's code: PUDO_ORIGIN_TERMINAL, else the Sasol locker nearest Midstream Ridge. */
async function originId(): Promise<string> {
  if (ORIGIN_SET()) return ORIGIN_SET();
  if (originCache) return originCache;
  try {
    const near = await pickupPoints(`lat=${DROP_OFF.lat}&lng=${DROP_OFF.lng}&order_closest=true`);
    console.log("Lockers nearest Midstream:", near.slice(0, 8).map((l) => `${l.code} ${l.name} (${l.address})`).join(" | "));
    const pick = near.slice(0, 8).find((l) => DROP_OFF.match.test(l.name));
    if (pick) {
      originCache = pick.code;
      console.log("Drop-off locker:", pick.code, pick.name);
      return pick.code;
    }
  } catch (e) {
    console.error("Couldn't find the drop-off locker", e);
  }
  return "K0000";
}
const PROVIDER = "tcg-locker";

export type Locker = { code: string; name: string; address: string; lat: number; lng: number };

async function shiplogic(path: string, init?: RequestInit): Promise<unknown> {
  const key = apiKey();
  if (!key) throw new Error("PUDO_API_KEY is not set");
  const failures: string[] = [];
  for (const base of workingBase ? [workingBase] : BASES) {
    const res = await fetch(`${base}${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json", "Content-Type": "application/json" },
    }).catch((e: Error) => {
      failures.push(`${base}: ${e.message}`);
      return null;
    });
    if (!res) continue;
    if (res.ok) {
      if (!workingBase) console.log("ShipLogic host in use:", base);
      workingBase = base;
      return res.json();
    }
    const body = (await res.text().catch(() => "")).slice(0, 120);
    failures.push(`${base}: ${res.status} ${body}`);
  }
  throw new Error(`ShipLogic ${path.split("?")[0]} failed (${failures.join(" | ")}) [key length ${key.length}]`);
}

function listOf(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) return raw;
  const o = raw as Record<string, unknown>;
  for (const k of ["pickup_points", "pickupPoints", "data", "results", "items"]) if (Array.isArray(o?.[k])) return o[k] as Record<string, unknown>[];
  return [];
}

function toLocker(p: Record<string, unknown>): Locker {
  const addr = (p.address ?? {}) as Record<string, unknown>;
  const address =
    typeof p.address === "string"
      ? p.address
      : String(addr.entered_address ?? [addr.street_address, addr.local_area, addr.city].filter(Boolean).join(", "));
  return {
    code: String(p.pickup_point_id ?? p.code ?? p.id ?? ""),
    name: String(p.name ?? ""),
    address,
    lat: Number(p.lat ?? p.latitude ?? addr.lat),
    lng: Number(p.lng ?? p.longitude ?? addr.lng),
  };
}

let logged = false;
async function pickupPoints(query: string): Promise<Locker[]> {
  const raw = await shiplogic(`/pickup-points?type=locker&${query}`);
  const list = listOf(raw);
  if (!logged && list[0]) {
    logged = true;
    console.log("ShipLogic pickup point sample", JSON.stringify(list[0]).slice(0, 600));
  }
  return list.map(toLocker).filter((l) => l.code);
}

let status: { at: number; online: boolean } | null = null;

/** True when the locker API answers (checked at most every 10 minutes). */
export async function lockersOnline(): Promise<boolean> {
  if (status && Date.now() - status.at < 600_000) return status.online;
  let online = false;
  try {
    online = (await pickupPoints("search=centurion")).length > 0;
  } catch (e) {
    console.error("Pudo lockers unavailable", e);
  }
  status = { at: Date.now(), online };
  return online;
}

/** Lockers matching a search, or nearest to a point. */
export async function searchLockers(q: { text?: string; lat?: number; lng?: number }, limit = 8): Promise<Locker[]> {
  try {
    if (q.lat !== undefined && q.lng !== undefined) {
      return (await pickupPoints(`lat=${q.lat}&lng=${q.lng}&order_closest=true`)).slice(0, limit);
    }
    const text = (q.text ?? "").trim();
    if (text.length < 2) return [];
    const direct = await pickupPoints(`search=${encodeURIComponent(text)}`);
    if (direct.length) return direct.slice(0, limit);
    // "Sasol Midstream" etc.: search the longest word, keep lockers matching every word.
    const words = text.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
    if (words.length < 2) return [];
    const longest = [...words].sort((a, b) => b.length - a.length)[0];
    return (await pickupPoints(`search=${encodeURIComponent(longest)}`))
      .filter((l) => words.every((w) => `${l.name} ${l.address}`.toLowerCase().includes(w)))
      .slice(0, limit);
  } catch (e) {
    console.error("Pudo locker search failed", e);
    return [];
  }
}

type RateRow = { rate?: number | string; service_level?: { code?: string; name?: string } };

/**
 * Locker-to-locker price (cents, incl. VAT) for these parcels from Midstream to the customer's
 * locker, from The Courier Guy. Null when it can't be fetched.
 */
export async function lockerRate(
  toCode: string,
  parcels: { length: number; width: number; height: number; kg: number }[],
): Promise<{ cents: number; service: string } | null> {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const raw = (await shiplogic("/rates", {
      method: "POST",
      body: JSON.stringify({
        collection_pickup_point_id: await originId(),
        collection_pickup_point_provider: PROVIDER,
        delivery_pickup_point_id: toCode,
        delivery_pickup_point_provider: PROVIDER,
        parcels: parcels.map((p) => ({
          parcel_description: "Trading cards",
          submitted_length_cm: p.length,
          submitted_width_cm: p.width,
          submitted_height_cm: p.height,
          submitted_weight_kg: p.kg,
        })),
        collection_min_date: today,
        delivery_min_date: today,
      }),
    })) as { rates?: RateRow[] };
    const options = (raw.rates ?? [])
      .map((r) => ({ cents: Math.round(Number(r.rate) * 100), service: r.service_level?.code ?? r.service_level?.name ?? "" }))
      .filter((r) => Number.isFinite(r.cents) && r.cents > 0)
      .sort((a, b) => a.cents - b.cents);
    if (!options.length) console.error("ShipLogic returned no rates", JSON.stringify(raw).slice(0, 600));
    return options[0] ?? null;
  } catch (e) {
    console.error("Pudo rates unavailable", e);
    return null;
  }
}
