"use client";

import { useState } from "react";

/** Filters: always shown on wide screens, behind a toggle on phones. */
export function FiltersPanel({ children, activeCount }: { children: React.ReactNode; activeCount: number }) {
  const [open, setOpen] = useState(false);
  return (
    <aside className="w-full md:w-64" aria-label="Filters">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="btn-ghost w-full justify-between md:hidden"
      >
        <span>Filters{activeCount ? ` (${activeCount})` : ""}</span>
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      <div className={`${open ? "mt-4 flex" : "hidden"} flex-col gap-7 md:mt-0 md:flex`}>{children}</div>
    </aside>
  );
}
