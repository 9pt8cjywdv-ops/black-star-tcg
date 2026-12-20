"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ripPackAction, type RipResult } from "../actions";

/** Shakes the pack, tears it open, then flips the card over. */
export function RipPack({
  openingId,
  tierName,
  demo,
}: {
  openingId: string;
  tierName: string;
  /** Preview only: reveal this card without opening a real pack. */
  demo?: { name: string; image: string | null; value: string };
}) {
  const router = useRouter();
  const [stage, setStage] = useState<"idle" | "ripping" | "shown">("idle");
  const [result, setResult] = useState<RipResult | null>(null);
  const [, start] = useTransition();

  function rip() {
    setStage("ripping");
    start(async () => {
      const action: Promise<RipResult> = demo
        ? Promise.resolve({
            ok: true,
            value: demo.value,
            card: { cardName: demo.name, cardImage: demo.image } as Extract<RipResult, { ok: true }>["card"],
          })
        : ripPackAction(openingId);
      const [r] = await Promise.all([action, new Promise((ok) => setTimeout(ok, 1600))]);
      setResult(r);
      setStage("shown");
    });
  }

  if (stage === "shown" && result?.ok) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="bst-flip relative h-64 w-44 overflow-hidden rounded-xl bg-panel-2 shadow-[0_0_40px_rgba(245,197,66,0.45)]">
          {result.card.cardImage ? (
            // eslint-disable-next-line @next/next/no-img-element -- product photos of any host
            <img src={result.card.cardImage} alt={result.card.cardName ?? ""} className="h-full w-full object-contain" />
          ) : (
            <span className="flex h-full items-center justify-center p-3 text-sm">{result.card.cardName}</span>
          )}
        </div>
        <p className="font-display text-xl font-bold">{result.card.cardName}</p>
        <p className="text-gold">Worth {result.value}</p>
        {demo ? (
          <button type="button" className="btn-ghost" onClick={() => { setStage("idle"); setResult(null); }}>Rip another</button>
        ) : (
          <button type="button" className="btn-ghost" onClick={() => router.refresh()}>Done</button>
        )}
      </div>
    );
  }
  if (stage === "shown" && result && !result.ok) {
    return <p role="alert" className="text-sm text-danger">{result.error}</p>;
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={`flex h-64 w-44 flex-col items-center justify-center rounded-xl border-2 border-gold bg-gradient-to-br from-panel-2 via-ink to-panel-2 text-center ${stage === "ripping" ? "bst-shake" : ""}`}
      >
        <span className="text-4xl text-gold">★</span>
        <span className="mt-2 font-display text-lg font-bold">BLACK STAR</span>
        <span className="text-sm text-soft">{tierName} pack</span>
      </div>
      <button type="button" onClick={rip} disabled={stage === "ripping"} className="btn-gold">
        {stage === "ripping" ? "Ripping…" : "Rip it open"}
      </button>
    </div>
  );
}
