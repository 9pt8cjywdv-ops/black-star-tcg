import { cacheLife, cacheTag } from "next/cache";
import { GAMES, type Product } from "./catalog";
import { config } from "./config";
import { getStore } from "./store";

export const absolute = (path: string) => new URL(path, config.siteUrl).toString();

export const BRAND: Record<string, string> = {
  pokemon: "Pokémon",
  "one-piece": "One Piece Card Game",
  "dragon-ball": "Dragon Ball Super Card Game",
  sports: "Sports cards",
};

/** Sealed product is new; raw singles and slabs are pre-owned collectibles. */
export const condition = (p: Product) => (p.type === "single" || p.type === "graded" ? "used" : "new");

export function availability(p: Product): "in_stock" | "out_of_stock" | "preorder" | "backorder" {
  if (p.isPreorder || p.stockNote) return "preorder";
  return p.stock > 0 ? "in_stock" : "out_of_stock";
}

export const rand = (cents: number) => (cents / 100).toFixed(2);

export async function activeProducts(): Promise<Product[]> {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  return getStore().listProducts({ view: "all" });
}

/** schema.org Product data for a product page (shown by Google as price and stock in results). */
export function productJsonLd(p: Product) {
  const avail = availability(p);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description || `${p.name} from Black Star TCG`,
    sku: p.id,
    ...(p.imageUrl ? { image: [absolute(p.imageUrl)] } : {}),
    brand: { "@type": "Brand", name: BRAND[p.game] ?? GAMES[p.game] },
    category: "Collectible trading cards",
    offers: {
      "@type": "Offer",
      url: absolute(`/product/${p.slug}`),
      priceCurrency: "ZAR",
      price: rand(p.priceCents),
      itemCondition: condition(p) === "new" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
      availability: {
        in_stock: "https://schema.org/InStock",
        out_of_stock: "https://schema.org/OutOfStock",
        preorder: "https://schema.org/PreOrder",
        backorder: "https://schema.org/BackOrder",
      }[avail],
      seller: { "@type": "Organization", name: "Black Star TCG" },
    },
  };
}
