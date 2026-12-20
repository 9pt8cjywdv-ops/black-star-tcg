export const GAMES = {
  pokemon: "Pokémon",
  "one-piece": "One Piece",
  "dragon-ball": "Dragon Ball",
  sports: "Sports cards",
} as const;
export type Game = keyof typeof GAMES;

export const PRODUCT_TYPES = {
  "booster-box": "Booster box",
  "booster-pack": "Booster pack",
  blister: "Blister",
  "etb-tin": "ETB / tin",
  upc: "Ultra-Premium Collection",
  "premium-collection": "Premium collection",
  "figure-box": "Figure box",
  single: "Single",
  graded: "Graded slab",
} as const;
export type ProductType = keyof typeof PRODUCT_TYPES;

export const SEALED_TYPES: ProductType[] = [
  "booster-box",
  "booster-pack",
  "blister",
  "etb-tin",
  "upc",
  "premium-collection",
  "figure-box",
];
export const SINGLES_TYPES: ProductType[] = ["single", "graded"];

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  game: Game;
  type: ProductType;
  language: string;
  setName: string | null;
  imageUrl: string | null;
  priceCents: number;
  compareAtCents: number | null;
  stock: number;
  isPreorder: boolean;
  releaseDate: string | null;
  /** Shown in place of the stock count, e.g. "Available January". */
  stockNote: string | null;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
};

/** Shop sections, used for the menu and the /shop?view= filter. */
export const SHOP_VIEWS = {
  all: "Shop all",
  sealed: "Sealed",
  singles: "Singles & graded",
  preorders: "Pre-orders",
} as const;
export type ShopView = keyof typeof SHOP_VIEWS;

export type ProductFilter = {
  view?: ShopView;
  type?: ProductType;
  game?: Game;
  inStockOnly?: boolean;
  /** Free-text search over name and set. */
  q?: string;
  sort?: "featured" | "price-asc" | "price-desc";
  includeInactive?: boolean;
};

export function isGame(v: unknown): v is Game {
  return typeof v === "string" && v in GAMES;
}
export function isProductType(v: unknown): v is ProductType {
  return typeof v === "string" && v in PRODUCT_TYPES;
}
export function isShopView(v: unknown): v is ShopView {
  return typeof v === "string" && v in SHOP_VIEWS;
}

export function matchesFilter(p: Product, f: ProductFilter): boolean {
  if (!f.includeInactive && !p.isActive) return false;
  if (f.view === "preorders" && !p.isPreorder) return false;
  if (f.view && f.view !== "preorders" && f.view !== "all" && p.isPreorder) return false;
  if ((!f.view || f.view === "all") && p.isPreorder) return false;
  if (f.view === "sealed" && !SEALED_TYPES.includes(p.type)) return false;
  if (f.view === "singles" && !SINGLES_TYPES.includes(p.type)) return false;
  if (f.type && p.type !== f.type) return false;
  if (f.game && p.game !== f.game) return false;
  if (f.inStockOnly && p.stock < 1) return false;
  if (f.q) {
    const hay = `${p.name} ${p.setName ?? ""}`.toLowerCase();
    if (!f.q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))) return false;
  }
  return true;
}

export function sortProducts(list: Product[], sort: ProductFilter["sort"] = "featured"): Product[] {
  const copy = [...list];
  switch (sort) {
    case "price-asc":
      return copy.sort((a, b) => a.priceCents - b.priceCents);
    case "price-desc":
      return copy.sort((a, b) => b.priceCents - a.priceCents);
    default:
      return copy.sort(
        (a, b) => Number(b.isFeatured) - Number(a.isFeatured) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
      );
  }
}
