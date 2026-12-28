import Link from "next/link";
import type { Product } from "@/lib/catalog";
import { formatZar } from "@/lib/money";
import { franchiseLabel, productDetail, stockStatus } from "@/lib/product-view";
import { QuickAdd } from "./cart/quick-add";
import { ProductImage } from "./product-image";
import { StockBadge } from "./stock-badge";
import { WishlistButton } from "./wishlist/wishlist-button";

/**
 * Product tile, in the order collectors scan: availability, photo, franchise and type,
 * name, detail, price, then the action.
 */
export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const status = stockStatus(product);
  const label = franchiseLabel(product);
  const detail = productDetail(product);
  const href = `/product/${product.slug}`;
  const onSale = product.compareAtCents && product.compareAtCents > product.priceCents;
  return (
    <article className="group card-hover relative flex h-full flex-col rounded-[22px] border border-line-hi/70 bg-panel-2/95 p-4 pt-3 backdrop-blur-sm sm:p-5 sm:pt-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <StockBadge {...status} />
        <WishlistButton
          className="-mr-2"
          item={{ productId: product.id, slug: product.slug, name: product.name, imageUrl: product.imageUrl, priceCents: product.priceCents, label }}
        />
      </div>

      <Link href={href} className="relative block aspect-square overflow-hidden rounded-2xl bg-white" tabIndex={-1} aria-hidden="true">
        <div className="absolute inset-[7%] transition-transform duration-500 ease-(--ease-premium) group-hover:scale-[1.06]">
          <ProductImage
            src={product.imageUrl}
            alt=""
            sizes="(max-width: 640px) 90vw, (max-width: 1100px) 45vw, 22vw"
            priority={priority}
          />
        </div>
        {onSale && (
          <span className="absolute top-3 left-3 rounded-full bg-ink/90 px-2.5 py-1 text-[11px] font-bold tracking-wide text-gold">SALE</span>
        )}
      </Link>

      <div className="mt-4 flex flex-1 flex-col">
        <span className="eyebrow line-clamp-1 text-[11.5px] text-muted">{label}</span>
        <h3 className="mt-2 font-display text-[17px] leading-snug font-bold sm:text-lg">
          <Link href={href} className="line-clamp-2 transition-colors hover:text-gold">
            {product.name}
          </Link>
        </h3>
        {detail && <p className="mt-1.5 line-clamp-1 text-sm text-muted">{detail}</p>}
        <div className="mt-auto flex items-baseline gap-2 pt-4">
          <span className="font-display text-[26px] leading-none font-bold text-gold">{formatZar(product.priceCents)}</span>
          {onSale && <span className="text-sm text-muted line-through">{formatZar(product.compareAtCents!)}</span>}
        </div>
        <div className="mt-4 flex gap-2">
          <Link href={href} className="btn-gold h-12 flex-1 text-[15px]">
            View product
          </Link>
          <QuickAdd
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
      </div>
    </article>
  );
}
