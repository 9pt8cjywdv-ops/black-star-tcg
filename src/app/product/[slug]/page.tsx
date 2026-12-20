import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddToCart } from "@/components/cart/add-to-cart";
import { StockAlertForm } from "@/components/signup-forms";
import { ProductCard } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { GAMES, PRODUCT_TYPES } from "@/lib/catalog";
import { formatZar } from "@/lib/money";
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
    <Suspense fallback={<div className="container-bst py-16 text-muted">Loading…</div>}>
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

  const stockText = product.isPreorder
    ? product.stock > 0
      ? "Pre-order open"
      : "Pre-order allocation full"
    : product.stockNote
      ? product.stockNote
      : product.stock < 1
        ? "Sold out"
        : `${product.stock} in stock`;

  return (
    <div className="container-bst pt-8 pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product)).replace(/</g, "\\u003c") }}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/" className="text-gold underline">Home</Link> /{" "}
        <Link href="/shop" className="text-gold underline">Shop</Link> / {PRODUCT_TYPES[product.type]}
      </nav>

      <div className="mt-6 flex flex-wrap gap-12">
        <div className="relative aspect-square flex-[1_1_480px] overflow-hidden rounded-3xl border border-line bg-panel">
          <div className="absolute inset-[10%]">
            <ProductImage src={product.imageUrl} alt={product.name} sizes="(max-width: 1000px) 80vw, 500px" priority />
          </div>
        </div>

        <div className="flex flex-[1_1_420px] flex-col gap-5">
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-lg border border-cyan-deep bg-panel px-2.5 py-1.5 text-cyan">{stockText}</span>
            <span className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-soft">{product.language}</span>
            <span className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-soft">{GAMES[product.game]}</span>
          </div>
          <h1 className="font-display text-3xl leading-tight font-bold md:text-4xl">{product.name}</h1>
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
          <dl className="border-t border-line text-[15px]">
            {[
              ["Shipping", "Pudo locker or PostNet from Centurion · price shown at checkout · 24–48h dispatch"],
              ["Set", product.setName ?? "—"],
              ["Type", PRODUCT_TYPES[product.type]],
              ...(product.isPreorder && product.releaseDate ? [["Release date", product.releaseDate]] : []),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line py-3.5">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16" aria-labelledby="related">
          <h2 id="related" className="mb-5 font-display text-2xl font-bold">More from {GAMES[product.game]}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-5">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
