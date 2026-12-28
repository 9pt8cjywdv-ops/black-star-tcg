"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { CloseIcon, MenuIcon } from "./icons";
import { NAV_LINKS } from "./nav-links";

/** Phones and tablets: a menu button that opens a slide-in drawer with every section. */
export function MobileNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const view = useSearchParams().get("view");

  // Close when the page changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false);
  }, [pathname, view]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-panel/80 text-text transition hover:border-gold/60 lg:hidden"
      >
        <MenuIcon />
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
          >
            <button
              type="button"
              aria-label="Close menu"
              className="bst-fade absolute inset-0 bg-ink/70 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />
            <div
              className="bst-drawer absolute inset-y-0 left-0 flex w-[min(86vw,360px)] flex-col overflow-y-auto border-r border-line-hi bg-panel p-5"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a")) setOpen(false);
              }}
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display text-lg font-bold tracking-[0.04em]">
                  BLACK STAR <span className="text-gold">TCG</span>
                </span>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setOpen(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-soft hover:text-gold"
                >
                  <CloseIcon />
                </button>
              </div>
              <nav aria-label="Main" className="flex flex-col">
                {NAV_LINKS.map((l) => {
                  const active = l.match(pathname, view);
                  return (
                    <div key={l.href} className="border-b border-line/70 py-1">
                      <Link
                        href={l.href}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-12 items-center justify-between rounded-lg px-2 text-[16px] font-semibold ${active ? "text-gold" : l.cyan ? "text-[#7fb0ff]" : "text-text"}`}
                      >
                        {l.label}
                        {active && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-gold"
                            aria-hidden="true"
                          />
                        )}
                      </Link>
                      {l.children && (
                        <div className="flex flex-wrap gap-x-4 gap-y-1 px-2 pb-2">
                          {l.children.slice(0, -1).map((c) => (
                            <Link
                              key={c.href}
                              href={c.href}
                              className="py-1.5 text-sm text-muted hover:text-gold"
                            >
                              {c.label}
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                <Link
                  href="/wishlist"
                  className="mt-2 flex min-h-12 items-center rounded-lg px-2 font-semibold text-text"
                >
                  Wishlist
                </Link>
                <Link
                  href="/account"
                  className="flex min-h-12 items-center rounded-lg px-2 font-semibold text-text"
                >
                  My account
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="flex min-h-12 items-center rounded-lg px-2 font-semibold text-[#7fb0ff]"
                  >
                    Admin
                  </Link>
                )}
              </nav>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
