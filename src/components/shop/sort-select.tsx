"use client";

import { useRouter } from "next/navigation";
import { ChevronIcon } from "../icons";

export function SortSelect({ value, options }: { value: string; options: { value: string; label: string; href: string }[] }) {
  const router = useRouter();
  return (
    <label className="relative flex items-center gap-2 text-sm text-muted">
      <span className="hidden sm:inline">Sort by</span>
      <select
        value={value}
        onChange={(e) => {
          const o = options.find((x) => x.value === e.target.value);
          if (o) router.push(o.href, { scroll: false });
        }}
        className="h-11 appearance-none rounded-xl border border-line-hi/80 bg-panel/90 pr-10 pl-4 text-sm font-medium text-text transition hover:border-gold/50 focus:border-gold/70 focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronIcon className="pointer-events-none absolute right-3.5 text-muted" />
    </label>
  );
}
