import { GAMES, PRODUCT_TYPES, type Product } from "./catalog";

export type StockTone = "green" | "gold" | "blue" | "grey";

/** One availability line for a product, from its real stock data. */
export function stockStatus(p: Product): { text: string; tone: StockTone } {
  if (p.isPreorder) return { text: p.stock > 0 ? "Pre-order" : "Pre-order full", tone: p.stock > 0 ? "blue" : "grey" };
  if (p.stockNote) return { text: p.stockNote, tone: "gold" };
  if (p.stock < 1) return { text: "Sold out", tone: "grey" };
  if (p.stock <= 3) return { text: `Only ${p.stock} left`, tone: "gold" };
  return { text: "In stock", tone: "green" };
}

export const franchiseLabel = (p: Product) => `${GAMES[p.game]} · ${PRODUCT_TYPES[p.type]}`;

const DATE = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" });

/** Short detail line: the set (when the name doesn't already say it), language and any release date. */
export function productDetail(p: Product): string {
  const parts: string[] = [];
  if (p.setName && !p.name.toLowerCase().includes(p.setName.toLowerCase())) parts.push(p.setName);
  if (p.language) parts.push(p.language);
  if (p.isPreorder && p.releaseDate) {
    const d = Date.parse(`${p.releaseDate}T12:00:00+02:00`);
    if (!Number.isNaN(d)) parts.push(`Releases ${DATE.format(d)}`);
  }
  return parts.join(" · ");
}
