import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FilterDropdowns } from "@/components/filter-dropdowns";
import { FiltersPanel } from "@/components/filters-panel";
import { ProductCard } from "@/components/product-card";
import {
  GAMES,
  isGame,
  isProductType,
  isShopView,
  PRODUCT_TYPES,
  SEALED_TYPES,
  SHOP_VIEWS,
  SINGLES_TYPES,
  type ProductFilter,
  type ProductType,
} from "@/lib/catalog";
import { getCatalog } from "@/lib/queries";

export const metadata: Metadata = { title: "Shop" };

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function ShopPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<div className="container-bst py-16 text-muted">Loading products…</div>}>
      <ShopContent searchParams={searchParams} />
    </Suspense>
  );
}

const SORTS = { featured: "Popularity", "price-asc": "Price: low to high", "price-desc": "Price: high to low" } as const;

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

async function ShopContent({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const view = isShopView(first(sp.view)) ? (first(sp.view) as ProductFilter["view"]) : "all";
  const type = isProductType(first(sp.type)) ? (first(sp.type) as ProductType) : undefined;
  const game = isGame(first(sp.game)) ? first(sp.game) : undefined;
  const sortRaw = first(sp.sort);
  const sort = sortRaw && sortRaw in SORTS ? (sortRaw as keyof typeof SORTS) : "featured";
  const inStockOnly = first(sp.stock) === "1";
  const q = first(sp.q)?.trim().slice(0, 80) || undefined;

  const filter: ProductFilter = { view, type, game: game as ProductFilter["game"], sort, inStockOnly, q };
  const products = await getCatalog(filter);

  const href = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    const merged = { view, type, game, sort: sort === "featured" ? undefined : sort, stock: inStockOnly ? "1" : undefined, q, ...patch };
    Object.entries(merged).forEach(([k, v]) => v && !(k === "view" && v === "all") && next.set(k, v));
    const s = next.toString();
    return s ? `/shop?${s}` : "/shop";
  };

  const typeChoices: ProductType[] =
    view === "sealed" ? SEALED_TYPES : view === "singles" ? SINGLES_TYPES : (Object.keys(PRODUCT_TYPES) as ProductType[]);
  const heading = q ? `Results for “${q}”` : game && view === "all" ? GAMES[game as keyof typeof GAMES] : SHOP_VIEWS[view ?? "all"];

  return (
    <div className="container-bst pt-8 pb-12">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/" className="text-gold underline">Home</Link> / {heading}
      </nav>
      <h1 className="mt-2 mb-6 font-display text-4xl font-bold md:text-5xl">{heading}</h1>

      {view === "sealed" && !q && (
        <nav aria-label="Sealed categories" className="-mx-1 mb-6 hidden gap-2 overflow-x-auto px-1 pb-1 text-sm lg:flex">
          {([undefined, ...SEALED_TYPES] as (ProductType | undefined)[]).map((t) => {
            const active = type === t;
            return (
              <Link
                key={t ?? "all"}
                href={href({ type: t })}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 rounded-full border px-4 py-2 whitespace-nowrap ${active ? "border-gold text-gold" : "border-line text-soft hover:border-muted"}`}
              >
                {t ? PRODUCT_TYPES[t] : "All sealed"}
              </Link>
            );
          })}
        </nav>
      )}

      {view === "singles" && !q && (
        <nav aria-label="Singles by game" className="-mx-1 mb-6 hidden gap-2 overflow-x-auto px-1 pb-1 text-sm lg:flex">
          {([undefined, "pokemon", "one-piece", "dragon-ball"] as (keyof typeof GAMES | undefined)[]).map((g) => {
            const active = game === g;
            return (
              <Link
                key={g ?? "all"}
                href={href({ game: g })}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 rounded-full border px-4 py-2 whitespace-nowrap ${active ? "border-gold text-gold" : "border-line text-soft hover:border-muted"}`}
              >
                {g ? GAMES[g] : "All singles & graded"}
              </Link>
            );
          })}
        </nav>
      )}

      <div className="flex flex-wrap items-start gap-8">
        <FiltersPanel
          dropdowns={
            <FilterDropdowns
              selects={[
                {
                  label: "Section",
                  value: view ?? "all",
                  options: (Object.keys(SHOP_VIEWS) as (keyof typeof SHOP_VIEWS)[]).map((v) => ({ label: SHOP_VIEWS[v], value: v, href: href({ view: v, type: undefined }) })),
                },
                {
                  label: "Product type",
                  value: type ?? "",
                  options: [
                    { label: "All types", value: "", href: href({ type: undefined }) },
                    ...typeChoices.map((t) => ({ label: PRODUCT_TYPES[t], value: t, href: href({ type: t }) })),
                  ],
                },
                {
                  label: "Game",
                  value: game ?? "",
                  options: [
                    { label: "All games", value: "", href: href({ game: undefined }) },
                    ...(Object.keys(GAMES) as (keyof typeof GAMES)[]).map((g) => ({ label: GAMES[g], value: g, href: href({ game: g }) })),
                  ],
                },
                {
                  label: "Stock",
                  value: inStockOnly ? "1" : "",
                  options: [
                    { label: "Everything", value: "", href: href({ stock: undefined }) },
                    { label: "In stock only", value: "1", href: href({ stock: "1" }) },
                  ],
                },
              ]}
            />
          }
        >
          <FilterGroup title="Section">
            {(Object.keys(SHOP_VIEWS) as (keyof typeof SHOP_VIEWS)[]).map((v) => (
              <Chip key={v} href={href({ view: v, type: undefined })} active={view === v && !type}>
                {SHOP_VIEWS[v]}
              </Chip>
            ))}
          </FilterGroup>
          <FilterGroup title="Product type">
            {typeChoices.map((t) => (
              <Chip key={t} href={href({ type: type === t ? undefined : t })} active={type === t}>
                {PRODUCT_TYPES[t]}
              </Chip>
            ))}
          </FilterGroup>
          <FilterGroup title="Game">
            {(Object.keys(GAMES) as (keyof typeof GAMES)[]).map((g) => (
              <Chip key={g} href={href({ game: game === g ? undefined : g })} active={game === g}>
                {GAMES[g]}
              </Chip>
            ))}
          </FilterGroup>
          <div className="flex">
            <Chip href={href({ stock: inStockOnly ? undefined : "1" })} active={inStockOnly}>
              In stock only
            </Chip>
          </div>
        </FiltersPanel>

        <section className="min-w-0 flex-[999_1_560px]" aria-label="Products">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted">
              Showing <span className="font-semibold text-text">{products.length}</span> product{products.length === 1 ? "" : "s"}
            </p>
            <div className="flex flex-wrap gap-2 text-sm" aria-label="Sort">
              {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((s) => (
                <Link
                  key={s}
                  href={href({ sort: s === "featured" ? undefined : s })}
                  aria-current={sort === s ? "true" : undefined}
                  className={`rounded-lg border px-3 py-2 ${sort === s ? "border-gold text-gold" : "border-line text-soft hover:border-muted"}`}
                >
                  {SORTS[s]}
                </Link>
              ))}
            </div>
          </div>
          {products.length === 0 ? (
            <div className="card p-10 text-center text-muted">
              Nothing matches those filters. <Link href="/shop" className="text-gold underline">Clear filters</Link>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-5">
              {products.map((p, i) => (
                <ProductCard key={p.id} product={p} priority={i < 3} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      <span className="eyebrow text-muted">{title}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={`inline-flex h-9 items-center rounded-full border px-3.5 text-sm whitespace-nowrap ${
        active ? "border-gold bg-gold font-semibold text-ink" : "border-line bg-ink/60 text-soft hover:border-gold hover:text-text"
      }`}
    >
      {children}
    </Link>
  );
}
