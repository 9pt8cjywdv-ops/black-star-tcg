"use client";

import { useEffect, useState } from "react";
import { SHOP_OPENS_AT } from "@/lib/opening";

function split(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
}

/**
 * Announcement bar. Before launch: a live countdown to midnight SAST on 11 January 2027
 * (SHOP_OPENS_AT, the same moment checkout unlocks). After launch: the delivery message.
 */
export function LaunchBar({ openText }: { openText: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // The clock is only known in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const left = now === null ? null : SHOP_OPENS_AT - now;
  if (left !== null && left <= 0) {
    return (
      <div className="border-b border-gold/20 bg-ink/90 px-4 py-2 text-center text-[13px] font-medium text-soft">{openText}</div>
    );
  }
  const t = left === null ? null : split(left);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <div className="border-b border-gold/25 bg-[linear-gradient(90deg,rgb(8_11_20/0.95),rgb(27_20_55/0.95),rgb(8_11_20/0.95))] px-4 py-2 [text-shadow:none]">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-center">
        <p className="text-[12px] font-semibold tracking-[0.14em] text-gold uppercase sm:text-[12.5px]">
          The countdown is on
          <span className="hidden font-medium tracking-normal text-soft normal-case sm:inline">
            {" "}— Black Star TCG officially launches 11 January 2027.
          </span>
        </p>
        <div className="flex items-center gap-1.5" role="timer" aria-label="Time until launch">
          {(
            [
              ["d", "Days"],
              ["h", "Hrs"],
              ["m", "Min"],
              ["s", "Sec"],
            ] as const
          ).map(([k, label]) => (
            <span key={k} className="flex items-baseline gap-1 rounded-md border border-gold/25 bg-ink/70 px-2 py-0.5">
              <span className="min-w-[2ch] text-center font-display text-[14px] font-bold text-text tabular-nums" suppressHydrationWarning>
                {t ? (k === "d" ? t.d : pad(t[k])) : "––"}
              </span>
              <span className="text-[10px] font-semibold tracking-wider text-muted uppercase">{label}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
