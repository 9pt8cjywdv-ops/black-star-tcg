import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FRANCHISE } from "@/components/franchise";
import { ChevronIcon, CloseIcon } from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import { FilterDrawer } from "@/components/shop/filter-drawer";
import { SortSelect } from "@/components/shop/sort-select";
import {
  GAMES,
  isGame,
  isProductType,
  isShopView,
  matchesFilter,
  PRODUCT_TYPES,
  SEALED_TYPES,
  SHOP_VIEWS,
  SINGLES_TYPES,
  type Game,
  type Product,
  type ProductFilter,
  type ProductType,
} from "@/lib/catalog";
import { getCatalog } from "@/lib/queries";

export const metadata: Metadata = { title: "Shop" };

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function ShopPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<ShopSkeleton />}>
      <ShopContent searchParams={searchParams} />
    </Suspense>
  );
}

function ShopSkeleton() {
  return (
    <div className="container-bst pt-10 pb-12" aria-busy="true" aria-label="Loading products">
      <div className="skeleton h-4 w-40" />
      <div className="skeleton mt-4 h-12 w-72" />
      <div className="mt-10 flex gap-8">
        <div className="skeleton hidden h-[520px] w-64 shrink-0 lg:block" />
        <div className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex flex-col gap-3 rounded-[22px] border border-line/60 bg-panel-2/60 p-5">
              <div className="skeleton h-4 w-24" />
              <div className="skeleton aspect-square w-full" />
              <div className="skeleton h-3 w-32" />
              <div className="skeleton h-5 w-full" />
              <div className="skeleton h-7 w-28" />
              <div className="skeleton h-12 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const SORTS = { featured: "Featured", "price-asc": "Price: low to high", "price-desc": "Price: high to low" } as const;

/** Price bands in Rand. Upper bound is exclusive. */
const PRICES = {
  "0-500": { label: "Under R500", min: 0, max: 500 },
  "500-2000": { label: "R500 – R2,000", min: 500, max: 2000 },
  "2000-5000": { label: "R2,000 – R5,000", min: 2000, max: 5000 },
  "5000-": { label: "R5,000 and up", min: 5000, max: Infinity },
} as const;
type PriceKey = keyof typeof PRICES;

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

type State = {
  view: NonNullable<ProductFilter["view"]>;
  type?: ProductType;
  game?: Game;
  set?: string;
  price?: PriceKey;
  stock: boolean;
  sort: keyof typeof SORTS;
  q?: string;
};

/** Every filter except the ones named in `skip`, so option counts reflect the other choices. */
function applies(p: Product, s: State, skip: (keyof State)[] = []) {
  if (!skip.includes("type") && s.type && p.type !== s.type) return false;
  if (!skip.includes("game") && s.game && p.game !== s.game) return false;
  if (!skip.includes("set") && s.set && p.setName !== s.set) return false;
  if (!skip.includes("stock") && s.stock && p.stock < 1) return false;
  if (!skip.includes("price") && s.price) {
    const r = PRICES[s.price];
    const rand = p.priceCents / 100;
    if (rand < r.min || rand >= r.max) return false;
  }
  return true;
}

async function ShopContent({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const rawPrice = first(sp.price);
  const sortRaw = first(sp.sort);
  const s: State = {
    view: isShopView(first(sp.view)) ? (first(sp.view) as State["view"]) : "all",
    type: isProductType(first(sp.type)) ? (first(sp.type) as ProductType) : undefined,
    game: isGame(first(sp.game)) ? (first(sp.game) as Game) : undefined,
    set: first(sp.set)?.slice(0, 120) || undefined,
    price: rawPrice && rawPrice in PRICES ? (rawPrice as PriceKey) : undefined,
    stock: first(sp.stock) === "1",
    sort: sortRaw && sortRaw in SORTS ? (sortRaw as State["sort"]) : "featured",
    q: first(sp.q)?.trim().slice(0, 80) || undefined,
  };

  // One catalogue read for the section (and search), then the side filters are applied here,
  // so each option can show how many products it would leave.
  const base = await getCatalog({ view: s.view, q: s.q, sort: s.sort });
  const products = base.filter((p) => applies(p, s) && matchesFilter(p, { view: s.view }));

  const href = (patch: Partial<Record<keyof State, string | undefined>>) => {
    const merged: Record<string, string | undefined> = {
      view: s.view,
      type: s.type,
      game: s.game,
      set: s.set,
      price: s.price,
      stock: s.stock ? "1" : undefined,
      sort: s.sort === "featured" ? undefined : s.sort,
      q: s.q,
      ...patch,
    };
    const next = new URLSearchParams();
    Object.entries(merged).forEach(([k, v]) => v && !(k === "view" && v === "all") && next.set(k, v));
    const str = next.toString();
    return str ? `/shop?${str}` : "/shop";
  };

  const count = (skip: keyof State, test: (p: Product) => boolean) => base.filter((p) => applies(p, s, [skip]) && test(p)).length;

  const typeChoices: ProductType[] = s.view === "sealed" ? SEALED_TYPES : s.view === "singles" ? SINGLES_TYPES : (Object.keys(PRODUCT_TYPES) as ProductType[]);
  const typeOptions = typeChoices
    .map((t) => ({ value: t, label: PRODUCT_TYPES[t], n: count("type", (p) => p.type === t) }))
    .filter((o) => o.n > 0 || s.type === o.value);
  const gameOptions = (Object.keys(GAMES) as Game[])
    .map((g) => ({ value: g, label: GAMES[g], n: count("game", (p) => p.game === g) }))
    .filter((o) => o.n > 0 || s.game === o.value);
  const sets = [...new Set(base.filter((p) => applies(p, s, ["set"])).map((p) => p.setName).filter(Boolean) as string[])].sort();
  const setOptions = sets.map((v) => ({ value: v, label: v, n: count("set", (p) => p.setName === v) }));
  if (s.set && !sets.includes(s.set)) setOptions.unshift({ value: s.set, label: s.set, n: 0 });
  const priceOptions = (Object.keys(PRICES) as PriceKey[])
    .map((k) => ({ value: k, label: PRICES[k].label, n: count("price", (p) => { const r = p.priceCents / 100; return r >= PRICES[k].min && r < PRICES[k].max; }) }))
    .filter((o) => o.n > 0 || s.price === o.value);
  const inStockN = count("stock", (p) => p.stock > 0);

  const active: { label: string; clear: string }[] = [
    ...(s.game ? [{ label: GAMES[s.game], clear: href({ game: undefined }) }] : []),
    ...(s.type ? [{ label: PRODUCT_TYPES[s.type], clear: href({ type: undefined }) }] : []),
    ...(s.set ? [{ label: s.set, clear: href({ set: undefined }) }] : []),
    ...(s.price ? [{ label: PRICES[s.price].label, clear: href({ price: undefined }) }] : []),
    ...(s.stock ? [{ label: "In stock", clear: href({ stock: undefined }) }] : []),
  ];
  const clearAll = href({ game: undefined, type: undefined, set: undefined, price: undefined, stock: undefined });

  const franchise = s.game && !s.q ? FRANCHISE[s.game] : null;
  const heading = s.q ? `Results for “${s.q}”` : s.game && s.view === "all" ? GAMES[s.game] : SHOP_VIEWS[s.view];

  const filters = (
    <div className="flex flex-col divide-y divide-line/70">
      <FilterSection title="Franchise" options={gameOptions} selected={s.game} hrefFor={(v) => href({ game: s.game === v ? undefined : v })} />
      <FilterSection title="Product type" options={typeOptions} selected={s.type} hrefFor={(v) => href({ type: s.type === v ? undefined : v })} />
      {setOptions.length > 1 || s.set ? (
        <FilterSection title="Set or collection" options={setOptions} selected={s.set} hrefFor={(v) => href({ set: s.set === v ? undefined : v })} scroll />
      ) : null}
      <FilterSection title="Price" options={priceOptions} selected={s.price} hrefFor={(v) => href({ price: s.price === v ? undefined : v })} />
      <FilterSection
        title="Availability"
        options={[{ value: "1", label: "In stock only", n: inStockN }]}
        selected={s.stock ? "1" : undefined}
        hrefFor={() => href({ stock: s.stock ? undefined : "1" })}
      />
    </div>
  );

  return (
    <div className="container-bst pt-8 pb-16">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/" className="transition hover:text-gold">Home</Link>
        <span className="mx-2 text-line-hi">/</span>
        <span className="text-soft">{heading}</span>
      </nav>

      {franchise ? (
        <div className={`relative mt-4 mb-8 overflow-hidden rounded-3xl border border-line-hi/70 p-8 md:p-12 ${franchise.bg}`}>
          <span className={`eyebrow ${franchise.accent}`}>{franchise.tagline}</span>
          <h1 className="mt-3 font-display text-4xl font-bold md:text-6xl">{GAMES[s.game!]}</h1>
          <p className="mt-3 max-w-lg text-soft">{franchise.blurb}.</p>
        </div>
      ) : (
        <h1 className="mt-3 mb-6 font-display text-4xl font-bold tracking-tight md:text-5xl">{heading}</h1>
      )}

      <QuickNav s={s} href={href} />

      <div className="flex items-start gap-8">
        <aside aria-label="Filters" className="sticky top-[150px] hidden max-h-[calc(100vh-170px)] w-64 shrink-0 overflow-y-auto rounded-2xl border border-line-hi/60 bg-panel/90 px-5 py-2 backdrop-blur-md lg:block">
          {filters}
          {active.length > 0 && (
            <Link href={clearAll} className="mb-3 block border-t border-line/70 pt-4 text-sm font-semibold text-gold hover:text-gold-hi">
              Clear all filters
            </Link>
          )}
        </aside>

        <section className="min-w-0 flex-1" aria-label="Products">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <FilterDrawer activeCount={active.length} resultCount={products.length}>
                {filters}
                {active.length > 0 && (
                  <Link href={clearAll} className="my-4 block text-sm font-semibold text-gold">Clear all filters</Link>
                )}
              </FilterDrawer>
              <p className="text-sm text-muted" aria-live="polite">
                <span className="font-semibold text-text">{products.length}</span> product{products.length === 1 ? "" : "s"}
              </p>
            </div>
            <SortSelect
              value={s.sort}
              options={(Object.keys(SORTS) as State["sort"][]).map((k) => ({ value: k, label: SORTS[k], href: href({ sort: k === "featured" ? undefined : k }) }))}
            />
          </div>

          {active.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2" aria-label="Active filters">
              {active.map((a) => (
                <Link
                  key={a.label}
                  href={a.clear}
                  aria-label={`Remove filter ${a.label}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gold/50 bg-gold/10 pr-2.5 pl-3.5 text-sm font-medium text-gold transition hover:bg-gold/20"
                >
                  {a.label}
                  <CloseIcon size={14} />
                </Link>
              ))}
              <Link href={clearAll} className="ml-1 text-sm text-muted underline-offset-4 hover:text-text hover:underline">
                Clear all
              </Link>
            </div>
          )}

          {products.length === 0 ? (
            <div className="card flex flex-col items-center gap-3 p-12 text-center">
              <p className="font-display text-xl font-bold">Nothing matches those filters</p>
              <p className="text-muted">Try removing a filter, or search for something else.</p>
              <Link href={clearAll} className="btn-gold mt-2">Clear filters</Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 min-[1180px]:grid-cols-3 min-[1560px]:grid-cols-4">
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

/** Horizontal tabs for the section: sealed product types, or singles by franchise. */
function QuickNav({ s, href }: { s: State; href: (p: Partial<Record<keyof State, string | undefined>>) => string }) {
  if (s.q) return null;
  const items =
    s.view === "sealed"
      ? ([undefined, ...SEALED_TYPES] as (ProductType | undefined)[]).map((t) => ({ key: t ?? "all", label: t ? PRODUCT_TYPES[t] : "All sealed", href: href({ type: t }), active: s.type === t }))
      : s.view === "singles"
        ? ([undefined, "graded", "single"] as (ProductType | undefined)[]).map((t) => ({ key: t ?? "all", label: t === "graded" ? "Graded slabs" : t === "single" ? "Raw singles" : "All singles & graded", href: href({ type: t }), active: s.type === t }))
        : null;
  if (!items) return null;
  return (
    <nav aria-label="Categories" className="-mx-5 mb-7 flex gap-1 overflow-x-auto border-b border-line/70 px-5 md:-mx-0 md:px-0">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          aria-current={i.active ? "page" : undefined}
          className={`relative shrink-0 px-3.5 py-3 text-sm font-medium whitespace-nowrap transition-colors ${i.active ? "text-gold" : "text-soft hover:text-text"}`}
        >
          {i.label}
          <span className={`absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-gold transition-transform ${i.active ? "scale-x-100" : "scale-x-0"}`} aria-hidden="true" />
        </Link>
      ))}
    </nav>
  );
}

function FilterSection({
  title,
  options,
  selected,
  hrefFor,
  scroll = false,
}: {
  title: string;
  options: { value: string; label: string; n: number }[];
  selected?: string;
  hrefFor: (v: string) => string;
  scroll?: boolean;
}) {
  if (options.length === 0) return null;
  return (
    <details open className="group/f py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between py-1.5 text-[13px] font-semibold tracking-wide text-text uppercase [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          {title}
          {selected && <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-label="filter on" />}
        </span>
        <ChevronIcon className="text-muted transition-transform duration-200 group-open/f:rotate-180" />
      </summary>
      <ul className={`mt-1.5 flex flex-col ${scroll ? "max-h-64 overflow-y-auto pr-1" : ""}`}>
        {options.map((o) => {
          const on = selected === o.value;
          return (
            <li key={o.value}>
              <Link
                href={hrefFor(o.value)}
                scroll={false}
                role="checkbox"
                aria-checked={on}
                className={`group/o flex min-h-10 items-center gap-3 rounded-lg px-1.5 text-[14.5px] transition-colors ${on ? "text-text" : "text-soft hover:text-text"} ${o.n === 0 && !on ? "opacity-50" : ""}`}
              >
                <span
                  className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition ${on ? "border-gold bg-gold text-ink" : "border-line-hi bg-ink/60 group-hover/o:border-gold/60"}`}
                  aria-hidden="true"
                >
                  {on && (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                <span className="text-xs text-muted tabular-nums">{o.n}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
