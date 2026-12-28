"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronIcon } from "./icons";

type Sub = { href: string; label: string };
type NavLink = {
  href: string;
  label: string;
  match: (p: string, v: string | null) => boolean;
  cyan?: boolean;
  children?: Sub[];
};

export const NAV_LINKS: NavLink[] = [
  { href: "/shop", label: "Shop All", match: (p, v) => p === "/shop" && (!v || v === "all") },
  {
    href: "/shop?view=sealed",
    label: "Sealed",
    match: (p, v) => p === "/shop" && v === "sealed",
    children: [
      { href: "/shop?view=sealed&type=booster-box", label: "Booster boxes" },
      { href: "/shop?view=sealed&type=booster-pack", label: "Booster packs" },
      { href: "/shop?view=sealed&type=etb-tin", label: "ETBs & tins" },
      { href: "/shop?view=sealed&type=blister", label: "Blisters" },
      { href: "/shop?view=sealed&type=upc", label: "Ultra-Premium Collections" },
      { href: "/shop?view=sealed&type=premium-collection", label: "Premium collections" },
      { href: "/shop?view=sealed", label: "All sealed" },
    ],
  },
  {
    href: "/shop?view=singles",
    label: "Singles & Graded",
    match: (p, v) => p === "/shop" && v === "singles",
    children: [
      { href: "/shop?view=singles&type=graded", label: "Graded slabs" },
      { href: "/shop?view=singles&type=single", label: "Raw singles" },
      { href: "/shop?view=singles&game=pokemon", label: "Pokémon singles" },
      { href: "/shop?view=singles", label: "All singles & graded" },
    ],
  },
  { href: "/auctions", label: "Auction House", match: (p) => p.startsWith("/auctions"), cyan: true },
  { href: "/shop?view=preorders", label: "Pre-orders", match: (p, v) => p === "/shop" && v === "preorders" },
  { href: "/raffle", label: "Raffles", match: (p) => p.startsWith("/raffle") },
  { href: "/sell", label: "Sell to Us", match: (p) => p.startsWith("/sell") },
  { href: "/news", label: "News", match: (p) => p.startsWith("/news") },
];

export function useActiveNav() {
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  return (i: number) => NAV_LINKS[i].match(pathname, view);
}

export function NavLinks() {
  const isActive = useActiveNav();
  return <NavList isActive={isActive} />;
}

export function NavLinksStatic() {
  return <NavList isActive={() => false} />;
}

/** Desktop row. Sections with sub-pages open a small menu on hover or keyboard focus. */
function NavList({ isActive }: { isActive: (i: number) => boolean }) {
  return (
    <nav aria-label="Main" className="flex items-center gap-1 text-[14.5px] font-medium">
      {NAV_LINKS.map((l, i) => {
        const active = isActive(i);
        const color = active ? "text-gold" : l.cyan ? "text-[#7fb0ff]" : "text-soft";
        return (
          <div key={l.href} className="group/nav relative">
            <Link
              href={l.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-11 items-center gap-1 rounded-lg px-3 whitespace-nowrap transition-colors hover:text-gold ${color}`}
            >
              {l.label}
              {l.children && <ChevronIcon size={14} className="opacity-60 transition group-hover/nav:rotate-180" />}
              <span
                className={`absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-gold transition-transform duration-300 ease-(--ease-premium) ${active ? "scale-x-100" : "scale-x-0 group-hover/nav:scale-x-100"}`}
                aria-hidden="true"
              />
            </Link>
            {l.children && (
              <div className="invisible absolute top-full left-0 z-50 pt-2 opacity-0 transition duration-200 group-focus-within/nav:visible group-focus-within/nav:opacity-100 group-hover/nav:visible group-hover/nav:opacity-100">
                <ul className="min-w-56 rounded-2xl border border-line-hi bg-panel/98 p-2 shadow-[0_24px_48px_-16px_rgb(0_0_0/0.7)] backdrop-blur-xl">
                  {l.children.map((c) => (
                    <li key={c.href}>
                      <Link href={c.href} className="block rounded-lg px-3 py-2.5 text-sm text-soft transition hover:bg-white/5 hover:text-gold">
                        {c.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
