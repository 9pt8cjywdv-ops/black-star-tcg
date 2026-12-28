"use client";

import { createPortal } from "react-dom";
import { useEffect, useState, type ReactNode } from "react";
import { CloseIcon, FilterIcon } from "../icons";

/** Phones and tablets: a Filters button that slides the filter panel in from the side. */
export function FilterDrawer({
  children,
  activeCount,
  resultCount,
}: {
  children: ReactNode;
  activeCount: number;
  resultCount: number;
}) {
  const [open, setOpen] = useState(false);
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
        onClick={() => setOpen(true)}
        aria-expanded={open}
        className="btn h-11 border border-line-hi/80 bg-panel/90 text-sm text-text hover:border-gold/50 lg:hidden"
      >
        <FilterIcon />
        Filters
        {activeCount > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[11px] font-bold text-ink">
            {activeCount}
          </span>
        )}
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Filters"
          >
            <button
              type="button"
              aria-label="Close filters"
              className="bst-fade absolute inset-0 bg-ink/70 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />
            <div
              className="bst-drawer-r absolute inset-y-0 right-0 flex w-[min(90vw,380px)] flex-col border-l border-line-hi bg-panel"
              onClick={(e) => {
                // Picking a filter navigates; close the drawer when a link is followed.
                if ((e.target as HTMLElement).closest("a")) setOpen(false);
              }}
            >
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <span className="font-display text-lg font-bold">Filters</span>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setOpen(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-soft hover:text-gold"
                >
                  <CloseIcon />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-2">{children}</div>
              <div className="border-t border-line p-4">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="btn-gold h-12 w-full"
                >
                  Show {resultCount} product{resultCount === 1 ? "" : "s"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
