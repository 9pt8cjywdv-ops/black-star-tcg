"use client";

import { useState } from "react";

/** Filters: always shown on wide screens, behind a toggle on phones and tablets. */
export function FiltersPanel({ children, activeCount }: { children: React.ReactNode; activeCount: number }) {
  const [open, setOpen] = useState(false);
  return (
    <aside className="w-full lg:w-60" aria-label="Filters">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="btn-ghost w-full justify-between lg:hidden"
      >
        <span>Filters{activeCount ? ` (${activeCount})` : ""}</span>
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      <div className={`${open ? "mt-4 flex" : "hidden"} flex-col gap-6 rounded-2xl border border-line bg-panel/90 p-5 backdrop-blur lg:mt-0 lg:flex`}>{children}</div>
    </aside>
  );
}
