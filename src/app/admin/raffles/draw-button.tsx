"use client";

import { useState, useTransition } from "react";
import { drawRaffleAction } from "./actions";

export function DrawButton({ raffleId, total }: { raffleId: string; total: number }) {
  const [result, setResult] = useState<{ message: string; ok: boolean } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className="btn-gold"
        disabled={pending || Boolean(result?.ok)}
        onClick={() => {
          if (!window.confirm(`Draw the winner now from ${total} entries? This can't be undone.`)) return;
          start(async () => setResult(await drawRaffleAction(raffleId)));
        }}
      >
        {pending ? "Drawing…" : "Draw the winner"}
      </button>
      {result && <p role="status" className={result.ok ? "text-sm text-gold" : "text-sm text-danger"}>{result.message}</p>}
    </div>
  );
}
