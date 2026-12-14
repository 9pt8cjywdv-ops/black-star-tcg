"use client";

import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  const d = Math.floor(s / 86400);
  const h = Math.floor(s / 3600) % 24;
  const m = Math.floor(s / 60) % 60;
  return d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m ${pad(s % 60)}s` : `${pad(h)}h ${pad(m)}m ${pad(s % 60)}s`;
}

/** Live countdown to `endsAt`. Renders a fixed placeholder until mounted to avoid a hydration mismatch. */
export function Countdown({ endsAt, className = "" }: { endsAt: string; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // The clock is only known in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  if (now === null) return <span className={className}>—</span>;
  const left = Date.parse(endsAt) - now;
  return (
    <span className={className} suppressHydrationWarning>
      {left <= 0 ? "Closed" : parts(left)}
    </span>
  );
}
