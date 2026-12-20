import type { ProductType } from "./catalog";

/**
 * Works out what an order needs to ship in, and what that costs, from Midstream, Centurion.
 * Pure functions only: the live Pudo prices come from src/lib/pudo.ts.
 */

export type BoxSize = "XS" | "S" | "M" | "L" | "XL";
export const BOX_ORDER: BoxSize[] = ["XS", "S", "M", "L", "XL"];

/** Pudo locker boxes (cm, kg) from The Courier Guy's locker API. */
export const PUDO_BOXES: Record<BoxSize, { dims: string; litres: number; maxKg: number; cm: [number, number, number] }> = {
  XS: { dims: "17 × 8 × 60 cm", litres: 8.16, maxKg: 2, cm: [60, 17, 8] },
  S: { dims: "41 × 8 × 60 cm", litres: 19.68, maxKg: 5, cm: [60, 41, 8] },
  M: { dims: "41 × 19 × 60 cm", litres: 46.74, maxKg: 10, cm: [60, 41, 19] },
  L: { dims: "41 × 41 × 60 cm", litres: 100.86, maxKg: 15, cm: [60, 41, 41] },
  XL: { dims: "41 × 69 × 60 cm", litres: 169.74, maxKg: 20, cm: [60, 69, 41] },
};

/** Packed size of one item: volume in litres (with padding), weight in kg, smallest box it fits. */
const ITEM: Record<ProductType, { litres: number; kg: number; minBox: BoxSize }> = {
  single: { litres: 0.05, kg: 0.05, minBox: "XS" },
  graded: { litres: 0.25, kg: 0.2, minBox: "XS" },
  "booster-pack": { litres: 0.1, kg: 0.03, minBox: "XS" },
  blister: { litres: 0.5, kg: 0.15, minBox: "XS" },
  "etb-tin": { litres: 4.5, kg: 1.2, minBox: "M" },
  "booster-box": { litres: 4.5, kg: 1.3, minBox: "M" },
  "figure-box": { litres: 4.5, kg: 1.1, minBox: "M" },
  "premium-collection": { litres: 7, kg: 1.6, minBox: "M" },
  upc: { litres: 14, kg: 3.5, minBox: "M" },
};

/** Boxes are never packed tighter than this share of their volume, to leave room for padding. */
const FILL = 0.7;
/** Box, bubble wrap and tape per parcel. */
const PACKAGING_KG = 0.3;

export type ShipItem = { type: ProductType; quantity: number };
export type Parcel = { size: BoxSize; kg: number };

/** Packs the order into as few Pudo boxes as possible, smallest box that fits each parcel. */
export function packParcels(items: ShipItem[]): Parcel[] {
  // Largest items first so they open the boxes.
  const units = items
    .flatMap((i) => Array.from({ length: i.quantity }, () => ITEM[i.type] ?? ITEM.single))
    .sort((a, b) => b.litres - a.litres);
  const open: { litres: number; kg: number; min: number }[] = [];
  const xl = PUDO_BOXES.XL;
  for (const u of units) {
    const min = BOX_ORDER.indexOf(u.minBox);
    const fits = open.find(
      (p) => (p.litres + u.litres) / FILL <= xl.litres && p.kg + u.kg + PACKAGING_KG <= xl.maxKg,
    );
    if (fits) {
      fits.litres += u.litres;
      fits.kg += u.kg;
      fits.min = Math.max(fits.min, min);
    } else open.push({ litres: u.litres, kg: u.kg, min });
  }
  return open.map((p) => {
    const kg = Math.round((p.kg + PACKAGING_KG) * 100) / 100;
    const size =
      BOX_ORDER.find(
        (s, i) => i >= p.min && p.litres / FILL <= PUDO_BOXES[s].litres && kg <= PUDO_BOXES[s].maxKg,
      ) ?? "XL";
    return { size, kg };
  });
}

/** Cards, slabs and packs only: these fit PostNet's prepaid 2 kg flyer bag. */
const FLYER_TYPES: ProductType[] = ["single", "graded", "booster-pack"];

/**
 * PostNet2PostNet counter-to-counter, the same anywhere in South Africa:
 * R99 for the prepaid 2 kg flyer, R109 up to 5 kg, then R25 per extra kg, 15 kg per parcel.
 */
export function postnetCents(items: ShipItem[]): number {
  const kg = items.reduce((s, i) => s + (ITEM[i.type] ?? ITEM.single).kg * i.quantity, 0) + PACKAGING_KG;
  if (kg <= 2 && items.every((i) => FLYER_TYPES.includes(i.type))) return 9_900;
  let total = 0;
  for (let left = kg; left > 0; left -= 15) {
    const parcel = Math.min(left, 15);
    total += 10_900 + Math.max(0, Math.ceil(parcel - 5)) * 2_500;
  }
  return total;
}

/**
 * Pudo locker-to-locker prices used when the live Pudo price can't be fetched (incl. VAT).
 * XS matches Pudo's published R68.75; the larger sizes are estimates until the live API is connected.
 */
export const PUDO_FALLBACK_CENTS: Record<BoxSize, number> = {
  XS: 6_875,
  S: 8_250,
  M: 9_625,
  L: 12_375,
  XL: 15_125,
};

/** Rounds a shipping charge up to the next whole rand. */
export function roundUpRand(cents: number): number {
  return Math.ceil(cents / 100) * 100;
}

/** Straight-line distance in km between two points. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** Midstream Estate, Centurion: where every parcel leaves from. */
export const ORIGIN = { name: "Midstream, Centurion", lat: -25.9203, lng: 28.1933 };
