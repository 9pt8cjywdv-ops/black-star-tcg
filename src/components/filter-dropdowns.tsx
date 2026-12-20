"use client";

import { useRouter } from "next/navigation";

export type FilterSelect = {
  label: string;
  value: string;
  options: { label: string; href: string; value: string }[];
};

/** Phones and tablets: each filter group is a dropdown that jumps straight to the filtered page. */
export function FilterDropdowns({ selects }: { selects: FilterSelect[] }) {
  const router = useRouter();
  return (
    <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4 lg:hidden">
      {selects.map((s) => (
        <label key={s.label} className="flex min-w-0 flex-col gap-1 text-xs font-semibold tracking-wider text-muted uppercase">
          {s.label}
          <select
            value={s.value}
            onChange={(e) => {
              const o = s.options.find((x) => x.value === e.target.value);
              if (o) router.push(o.href);
            }}
            className="field h-11 w-full truncate text-sm font-medium tracking-normal text-text normal-case"
          >
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
