/** Formats ZAR cents as "R3,999" or "R3,999.50". */
export function formatZar(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const rands = Math.floor(abs / 100);
  const rest = abs % 100;
  const grouped = rands.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const text = rest === 0 ? `R${grouped}` : `R${grouped}.${rest.toString().padStart(2, "0")}`;
  return negative ? `-${text}` : text;
}

/** Parses "3999", "3 999", "R3,999.50" into cents. Returns null for anything else. */
export function parseZarToCents(input: string): number | null {
  const cleaned = input.replace(/[R\s,]/gi, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}
