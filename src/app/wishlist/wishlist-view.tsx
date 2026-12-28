"use client";

import Link from "next/link";
import { ProductImage } from "@/components/product-image";
import { useWishlist } from "@/components/wishlist/wishlist-context";
import { formatZar } from "@/lib/money";

export function WishlistView() {
  const { items, ready, remove } = useWishlist();
  if (!ready) {
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-96" />)}
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-4 p-12 text-center">
        <p className="font-display text-xl font-bold">Nothing saved yet</p>
        <p className="max-w-sm text-muted">Browse the shop and tap the heart on the boxes, packs and slabs you&apos;re after.</p>
        <Link href="/shop" className="btn-gold mt-2">Browse the shop</Link>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5">
      {items.map((i) => (
        <article key={i.productId} className="group card-hover flex flex-col rounded-[22px] border border-line-hi/70 bg-panel-2/95 p-5">
          <Link href={`/product/${i.slug}`} className="relative block aspect-square overflow-hidden rounded-2xl bg-white" tabIndex={-1} aria-hidden="true">
            <div className="absolute inset-[7%] transition-transform duration-500 ease-(--ease-premium) group-hover:scale-[1.06]">
              <ProductImage src={i.imageUrl} alt="" sizes="(max-width: 640px) 90vw, 25vw" />
            </div>
          </Link>
          <span className="eyebrow mt-4 text-[11.5px] text-muted">{i.label}</span>
          <h2 className="mt-2 font-display text-lg leading-snug font-bold">
            <Link href={`/product/${i.slug}`} className="line-clamp-2 hover:text-gold">{i.name}</Link>
          </h2>
          <span className="mt-auto pt-4 font-display text-2xl font-bold text-gold">{formatZar(i.priceCents)}</span>
          <span className="text-xs text-muted">Price when saved. The product page shows today&apos;s price.</span>
          <div className="mt-4 flex gap-2">
            <Link href={`/product/${i.slug}`} className="btn-gold h-12 flex-1">View product</Link>
            <button type="button" onClick={() => remove(i.productId)} className="btn-ghost h-12" aria-label={`Remove ${i.name} from wishlist`}>
              Remove
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
