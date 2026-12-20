import Link from "next/link";
import { PRODUCT_TYPES, type Product } from "@/lib/catalog";
import { formatZar } from "@/lib/money";
import { AddToCart } from "./cart/add-to-cart";
import { ProductImage } from "./product-image";

function tagFor(p: Product): string {
  if (p.isPreorder) return "Pre-order";
  if (p.stock < 1) return "Sold out";
  if (p.type === "graded") return "Graded";
  if (p.type === "single") return "Single";
  if (p.isFeatured) return "Best seller";
  if (p.stock <= 3) return "Low stock";
  if (p.language !== "English") return p.language;
  return "In stock";
}

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  return (
    <article className="card flex flex-col overflow-hidden">
      <Link href={`/product/${product.slug}`} className="relative block aspect-square bg-panel-2" aria-label={product.name}>
        <div className="absolute inset-[12%]">
          <ProductImage
            src={product.imageUrl}
            alt=""
            sizes="(max-width: 640px) 80vw, (max-width: 1100px) 40vw, 20vw"
            priority={priority}
          />
        </div>
        <span className="absolute top-3 left-3 rounded-md bg-ink px-2 py-1 text-[11px] font-semibold text-cyan">
          {tagFor(product)}
        </span>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <span className="text-xs text-muted">{PRODUCT_TYPES[product.type]}</span>
        <Link href={`/product/${product.slug}`} className="text-[15px] leading-snug font-semibold hover:text-gold">
          {product.name}
        </Link>
        <div className="flex items-baseline gap-2">
          <span className="font-display text-xl font-bold text-gold">{formatZar(product.priceCents)}</span>
          {product.compareAtCents && product.compareAtCents > product.priceCents && (
            <span className="text-sm text-muted line-through">{formatZar(product.compareAtCents)}</span>
          )}
        </div>
        <AddToCart
          className="mt-auto"
          product={{
            productId: product.id,
            slug: product.slug,
            name: product.name,
            imageUrl: product.imageUrl,
            priceCents: product.priceCents,
            maxQuantity: product.stock,
          }}
        />
      </div>
    </article>
  );
}
