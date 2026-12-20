import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { listNews } from "@/lib/news";
import { absolute, activeProducts } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  const [products, news] = await Promise.all([activeProducts(), listNews({ limit: 500 }).catch(() => [])]);
  const pages = ["/", "/shop", "/shop?view=sealed", "/shop?view=singles", "/shop?view=preorders", "/auctions", "/raffle", "/news", "/sell", "/about", "/contact"];
  return [
    ...pages.map((p) => ({ url: absolute(p), changeFrequency: "daily" as const, priority: p === "/" ? 1 : 0.7 })),
    ...products.map((p) => ({ url: absolute(`/product/${p.slug}`), changeFrequency: "daily" as const, priority: 0.8 })),
    ...news.map((n) => ({ url: absolute(`/news/${n.slug}`), lastModified: n.publishedAt, changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}
