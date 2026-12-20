"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const LINKS = [
  { href: "/shop", label: "Shop all", match: (p: string, v: string | null) => p === "/shop" && (!v || v === "all") },
  { href: "/shop?view=sealed", label: "Sealed", match: (p: string, v: string | null) => p === "/shop" && v === "sealed" },
  { href: "/shop?view=singles", label: "Singles & graded", match: (p: string, v: string | null) => p === "/shop" && v === "singles" },
  { href: "/auctions", label: "Auction house", match: (p: string) => p.startsWith("/auctions"), cyan: true },
  { href: "/raffle", label: "Raffle", match: (p: string) => p.startsWith("/raffle") },
  { href: "/news", label: "News", match: (p: string) => p.startsWith("/news") },
  { href: "/sell", label: "Sell to us", match: (p: string) => p.startsWith("/sell") },
  { href: "/shop?view=preorders", label: "Pre-orders", match: (p: string, v: string | null) => p === "/shop" && v === "preorders" },
];

export function NavLinks() {
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  return <NavList isActive={(i) => LINKS[i].match(pathname, view)} />;
}

export function NavLinksStatic() {
  return <NavList isActive={() => false} />;
}

function NavList({ isActive }: { isActive: (i: number) => boolean }) {
  return (
    <nav
      aria-label="Main"
      className="-mx-5 flex snap-x scroll-px-5 gap-x-5 overflow-x-auto px-5 md:-mx-8 md:scroll-px-8 md:px-8 text-[15px] font-medium whitespace-nowrap [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:gap-y-1 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {LINKS.map((l, i) => {
        const active = isActive(i);
        const color = l.cyan ? "text-cyan" : active ? "text-gold" : "text-soft";
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 snap-start border-b-2 py-1.5 hover:text-gold ${color} ${active ? (l.cyan ? "border-cyan" : "border-gold") : "border-transparent"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
