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
      className="grid grid-cols-4 gap-2 text-[12.5px] font-semibold min-[400px]:text-[13.5px] sm:flex sm:flex-wrap sm:gap-x-5 sm:gap-y-1 sm:text-[15px] sm:font-medium"
    >
      {LINKS.map((l, i) => {
        const active = isActive(i);
        const color = l.cyan ? "text-cyan" : active ? "text-gold" : "text-soft";
        // Phones: equal boxed buttons in two rows of four. Wider screens: a plain underlined row.
        const phone = active
          ? l.cyan
            ? "border-cyan bg-cyan/10"
            : "border-gold bg-gold/10"
          : l.cyan
            ? "border-cyan-deep bg-panel/80"
            : "border-line bg-panel/80";
        const wide = active ? (l.cyan ? "sm:border-cyan" : "sm:border-gold") : "sm:border-transparent";
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center rounded-lg border px-1 text-center leading-tight hover:text-gold sm:min-h-0 sm:rounded-none sm:border-0 sm:border-b-2 sm:bg-transparent sm:px-0 sm:py-1.5 sm:whitespace-nowrap ${color} ${phone} ${wide}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
