import Link from "next/link";
import { Suspense } from "react";
import { CartButton } from "./cart/cart-button";
import { NavLinks, NavLinksStatic } from "./nav-links";
import { ShopBanner } from "./shop-banner";
import { StarIcon } from "./star-backdrop";
import { UserMenu } from "./user-menu";

export function SiteHeader({ freeShippingText }: { freeShippingText: string }) {
  return (
    <header>
      <div className="bg-gold px-4 py-2 text-center text-[13px] font-semibold text-ink"><ShopBanner openText={freeShippingText} /></div>
      <div className="container-bst flex flex-wrap items-center gap-x-6 gap-y-3 py-5">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Black Star TCG home">
          <StarIcon />
          <span className="font-display text-[22px] font-bold tracking-[0.04em]">
            BLACK STAR <span className="text-gold">TCG</span>
          </span>
        </Link>
        <div className="order-3 w-full lg:order-none lg:w-auto lg:flex-1 lg:basis-[420px]">
          <Suspense fallback={<NavLinksStatic />}>
            <NavLinks />
          </Suspense>
        </div>
        <form action="/shop" role="search" className="order-4 flex h-11 w-full items-center gap-2 rounded-xl border border-line bg-panel px-3 lg:order-none lg:w-auto lg:min-w-40 lg:flex-[0_1_220px]">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A0A0B4" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <label className="sr-only" htmlFor="site-search">
            Search
          </label>
          <input
            id="site-search"
            name="q"
            type="search"
            placeholder="Search sets, cards, slabs"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </form>
        <div className="ml-auto flex items-center gap-4 lg:ml-0">
          <Suspense fallback={<span className="w-14" />}>
            <UserMenu />
          </Suspense>
          <CartButton />
        </div>
      </div>
    </header>
  );
}
