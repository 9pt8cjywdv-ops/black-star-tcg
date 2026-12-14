import { cacheLife, cacheTag } from "next/cache";
import type { ProductFilter } from "./catalog";
import { getStore } from "./store";

// Catalogue reads are cached and tagged "products". Every product or stock change calls
// updateTag/revalidateTag("products") so shoppers see it straight away.

export async function getCatalog(filter: ProductFilter) {
  "use cache";
  cacheTag("products");
  cacheLife("minutes");
  return getStore().listProducts(filter);
}

export async function getProductPage(slug: string) {
  "use cache";
  cacheTag("products");
  cacheLife("minutes");
  return getStore().getProductBySlug(slug);
}
