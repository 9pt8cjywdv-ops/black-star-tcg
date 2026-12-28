import Link from "next/link";
import { Suspense } from "react";
import { CartButton } from "./cart/cart-button";
import { SearchIcon } from "./icons";
import { LaunchBar } from "./launch-bar";
import { MobileNav } from "./mobile-nav";
import { NavLinks, NavLinksStatic } from "./nav-links";
import { StarIcon } from "./star-backdrop";
import { MobileNavSlot, UserMenu } from "./user-menu";
import { WishlistLink } from "./wishlist/wishlist-link";

function SearchForm({ id, className = "" }: { id: string; className?: string }) {
  return (
    <form action="/shop" role="search" className={`group/search relative flex h-12 items-center ${className}`}>
      <label className="sr-only" htmlFor={id}>
        Search cards, sets and products
      </label>
      <SearchIcon className="pointer-events-none absolute left-4 z-10 text-muted transition group-focus-within/search:text-gold" />
      <input
        id={id}
        name="q"
        type="search"
        placeholder="Search cards, sets, slabs and sealed…"
        className="h-full w-full rounded-2xl border border-line-hi/80 bg-ink/75 pr-4 pl-11 text-[15px] text-text backdrop-blur transition placeholder:text-muted focus:border-gold/70 focus:bg-ink/90 focus:shadow-[0_0_0_4px_rgb(245_206_83/0.12)] focus:outline-none"
      />
    </form>
  );
}

export function SiteHeader({ freeShippingText }: { freeShippingText: string }) {
  return (
    <>
      <LaunchBar openText={freeShippingText} />
      <header className="sticky top-0 z-50 border-b border-line/80 bg-ink/80 backdrop-blur-xl supports-[backdrop-filter]:bg-ink/65">
        <div className="container-bst flex items-center gap-3 py-3 lg:gap-6 lg:py-4">
          <Suspense fallback={<span className="h-11 w-11 lg:hidden" />}>
            <MobileNavSlot>{(isAdmin) => <MobileNav isAdmin={isAdmin} />}</MobileNavSlot>
          </Suspense>
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Black Star TCG home">
            <StarIcon size={30} />
            <span className="font-display text-[19px] font-bold tracking-[0.04em] sm:text-[22px]">
              BLACK STAR <span className="text-gold">TCG</span>
            </span>
          </Link>
          <SearchForm id="site-search" className="hidden max-w-[640px] flex-1 md:flex" />
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden sm:block">
              <WishlistLink />
            </div>
            <Suspense fallback={<span className="h-11 w-11" />}>
              <UserMenu />
            </Suspense>
            <CartButton />
          </div>
        </div>
        <div className="container-bst pb-3 md:hidden">
          <SearchForm id="site-search-mobile" />
        </div>
        <div className="hidden border-t border-line/60 lg:block">
          <div className="container-bst flex items-center">
            <Suspense fallback={<NavLinksStatic />}>
              <NavLinks />
            </Suspense>
          </div>
        </div>
      </header>
    </>
  );
}
