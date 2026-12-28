import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddToCart } from "@/components/cart/add-to-cart";
import { StockAlertForm } from "@/components/signup-forms";
import { ProductCard } from "@/components/product-card";
import { LockIcon, ShieldIcon, TruckIcon } from "@/components/icons";
import { ProductImage } from "@/components/product-image";
import { StockBadge } from "@/components/stock-badge";
import { WishlistButton } from "@/components/wishlist/wishlist-button";
import { GAMES, PRODUCT_TYPES } from "@/lib/catalog";
import { formatZar } from "@/lib/money";
import { franchiseLabel, stockStatus } from "@/lib/product-view";
import { getCatalog, getProductPage } from "@/lib/queries";
import { productJsonLd } from "@/lib/seo";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const product = await getProductPage((await params).slug);
  if (!product) return { title: "Product not found" };
  return {
    title: product.name,
    description: product.description || `${product.name} from Black Star TCG, shipped from Centurion.`,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: { title: product.name, type: "website", ...(product.imageUrl ? { images: [product.imageUrl] } : {}) },
  };
}

export default function ProductPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="container-bst grid gap-8 pt-14 pb-12 lg:grid-cols-2"><div className="skeleton aspect-square" /><div className="skeleton h-[560px]" /></div>}>
      <ProductDetail params={params} />
    </Suspense>
  );
}

async function ProductDetail({ params }: { params: Params }) {
  const product = await getProductPage((await params).slug);
  if (!product || !product.isActive) notFound();

  const related = (await getCatalog({ view: product.isPreorder ? "preorders" : "all", game: product.game }))
    .filter((p) => p.id !== product.id)
    .slice(0, 4);

  const status = stockStatus(product);
  const label = franchiseLabel(product);

  return (
    <div className="container-bst pt-8 pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product)).replace(/</g, "\\u003c") }}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/" className="transition hover:text-gold">Home</Link>
        <span className="mx-2 text-line-hi">/</span>
        <Link href={`/shop?game=${product.game}`} className="transition hover:text-gold">{GAMES[product.game]}</Link>
        <span className="mx-2 text-line-hi">/</span>
        <span className="text-soft">{PRODUCT_TYPES[product.type]}</span>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
        <div className="lg:sticky lg:top-36 lg:self-start">
          <div className="rounded-[28px] border border-line-hi/70 bg-panel-2 p-4 sm:p-5">
            <div className="relative aspect-square overflow-hidden rounded-[22px] border border-line/70 bg-panel">
              <div className="absolute inset-[10%]">
                <ProductImage src={product.imageUrl} alt={product.name} sizes="(max-width: 1000px) 80vw, 500px" priority />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5 rounded-[28px] border border-line-hi/70 bg-panel/95 p-6 backdrop-blur-md sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <StockBadge {...status} className="text-sm" />
            <WishlistButton
              className="-mr-2"
              item={{ productId: product.id, slug: product.slug, name: product.name, imageUrl: product.imageUrl, priceCents: product.priceCents, label }}
            />
          </div>
          <div>
            <span className="eyebrow text-muted">{label}</span>
            <h1 className="mt-2 font-display text-3xl leading-tight font-bold tracking-tight md:text-[40px]">{product.name}</h1>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="font-display text-4xl font-bold text-gold">{formatZar(product.priceCents)}</span>
            {product.compareAtCents && product.compareAtCents > product.priceCents && (
              <span className="text-lg text-muted line-through">{formatZar(product.compareAtCents)}</span>
            )}
          </div>
          {product.description && <p className="leading-relaxed text-soft">{product.description}</p>}
          {product.stock < 1 && !product.isPreorder && !product.stockNote ? (
            <StockAlertForm productId={product.id} />
          ) : null}
          <AddToCart
            withQuantity
            product={{
              productId: product.id,
              slug: product.slug,
              name: product.name,
              imageUrl: product.imageUrl,
              priceCents: product.priceCents,
              maxQuantity: product.stock,
            }}
          />
          <ul className="grid gap-2.5 rounded-2xl border border-line/80 bg-ink/40 p-4 text-sm text-soft">
            <li className="flex items-center gap-3"><ShieldIcon size={18} className="text-gold" /> Authentic, never resealed</li>
            <li className="flex items-center gap-3"><TruckIcon size={18} className="text-gold" /> Pudo locker or PostNet anywhere in South Africa · 24–48h dispatch</li>
            <li className="flex items-center gap-3"><LockIcon size={18} className="text-gold" /> Secure checkout: card, Apple Pay, Google Pay or instant EFT</li>
          </ul>
          <dl className="text-[15px]">
            {[
              ["Franchise", GAMES[product.game]],
              ["Set", product.setName ?? "—"],
              ["Type", PRODUCT_TYPES[product.type]],
              ["Language", product.language],
              ...(product.isPreorder && product.releaseDate ? [["Release date", product.releaseDate]] : []),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line/80 py-3.5 last:border-0">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16" aria-labelledby="related">
          <h2 id="related" className="mb-5 font-display text-2xl font-bold md:text-3xl">More from {GAMES[product.game]}</h2>
          <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
