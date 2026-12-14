// South Africa is UTC+2 all year (no daylight saving), so these conversions are fixed.
const OFFSET_MS = 2 * 3600_000;

/** ISO timestamp -> "YYYY-MM-DDTHH:mm" in SAST, for <input type="datetime-local">. */
export function isoToSastInput(iso: string): string {
  return new Date(Date.parse(iso) + OFFSET_MS).toISOString().slice(0, 16);
}

/** "YYYY-MM-DDTHH:mm" typed in SAST -> ISO timestamp. Returns null if malformed. */
export function sastInputToIso(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const t = Date.parse(`${value}:00+02:00`);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}
