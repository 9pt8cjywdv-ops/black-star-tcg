"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ripPackAction, type RipResult } from "../actions";

type Stage = "idle" | "shaking" | "tearing" | "rising" | "shown" | "error";
type Tier = { key: "common" | "rare" | "epic" | "legendary"; label: string; color: string; sparks: number };

/** How big the moment feels, by card value. */
function tierFor(cents: number): Tier {
  if (cents >= 1_000_000) return { key: "legendary", label: "LEGENDARY PULL", color: "#f5c542", sparks: 28 };
  if (cents >= 500_000) return { key: "epic", label: "EPIC PULL", color: "#c77dff", sparks: 18 };
  if (cents >= 100_000) return { key: "rare", label: "RARE PULL", color: "#4fd1ff", sparks: 10 };
  return { key: "common", label: "", color: "#a0a0b4", sparks: 0 };
}

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Tiny synthesised sounds (no files): a paper rip, then a chime that gets grander with the card's value. */
function useSound() {
  const ctx = useRef<AudioContext | null>(null);
  const get = () => {
    try {
      ctx.current ??= new AudioContext();
      return ctx.current;
    } catch {
      return null;
    }
  };
  return {
    unlock: () => void get()?.resume(),
    rip() {
      const a = get();
      if (!a) return;
      const len = a.sampleRate * 0.35;
      const buf = a.createBuffer(1, len, a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
      const src = a.createBufferSource();
      const f = a.createBiquadFilter();
      f.type = "highpass";
      f.frequency.value = 1500;
      const g = a.createGain();
      g.gain.value = 0.35;
      src.buffer = buf;
      src.connect(f).connect(g).connect(a.destination);
      src.start();
    },
    chime(tier: Tier["key"]) {
      const a = get();
      if (!a) return;
      const notes = { common: [523], rare: [523, 659], epic: [523, 659, 784], legendary: [523, 659, 784, 1047] }[tier];
      notes.forEach((hz, i) => {
        const o = a.createOscillator();
        const g = a.createGain();
        o.type = "triangle";
        o.frequency.value = hz;
        const t = a.currentTime + i * 0.12;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        o.connect(g).connect(a.destination);
        o.start(t);
        o.stop(t + 1);
      });
    },
  };
}

export function RipPack({
  openingId,
  tierName,
  demo,
}: {
  openingId: string;
  tierName: string;
  /** Preview only: reveal this card without opening a real pack. */
  demo?: { name: string; image: string | null; value: string; valueCents: number };
}) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("idle");
  const [result, setResult] = useState<RipResult | null>(null);
  const [muted, setMuted] = useState(false);
  const [, start] = useTransition();
  const sound = useSound();

  function rip() {
    if (!muted) sound.unlock();
    setResult(null);
    setStage("shaking");
    start(async () => {
      const action: Promise<RipResult> = demo
        ? Promise.resolve({
            ok: true,
            value: demo.value,
            card: { cardName: demo.name, cardImage: demo.image, valueCents: demo.valueCents } as Extract<RipResult, { ok: true }>["card"],
          })
        : ripPackAction(openingId);
      const [r] = await Promise.all([action, wait(1100)]);
      if (!r.ok) {
        setResult(r);
        setStage("error");
        return;
      }
      setResult(r);
      setStage("tearing");
      if (!muted) sound.rip();
      await wait(650);
      setStage("rising");
      await wait(900);
      setStage("shown");
      if (!muted) sound.chime(tierFor(r.card.valueCents ?? 0).key);
    });
  }

  const card = result?.ok ? result.card : null;
  const tier = tierFor(card?.valueCents ?? 0);
  const opened = stage === "tearing" || stage === "rising" || stage === "shown";

  if (stage === "error" && result && !result.ok) {
    return <p role="alert" className="max-w-xs text-sm text-danger">{result.error}</p>;
  }

  return (
    <div className="isolate flex max-w-full flex-col items-center gap-4 overflow-x-clip px-6" style={{ ["--glow" as string]: tier.color }}>
      <div className="relative mt-24 flex h-[22rem] w-60 items-end justify-center">
        {/* Screen flash for the big ones */}
        {stage === "shown" && tier.key === "legendary" && <div aria-hidden className="bst-flash pointer-events-none fixed inset-0 z-40 bg-white" />}

        {/* Light pouring out of the opened pack */}
        {opened && <div aria-hidden className="bst-beams pointer-events-none absolute bottom-28 left-1/2 h-80 w-80" />}

        {/* The card: rises out of the pack face down, then flips */}
        {card && (stage === "rising" || stage === "shown") && (
          <div className={`absolute bottom-20 z-10 h-64 w-44 ${stage === "rising" ? "bst-rise" : ""}`} style={{ perspective: "900px" }}>
            <div className={`bst-card relative h-full w-full ${stage === "shown" ? "bst-flipped" : ""}`}>
              <div className="bst-face absolute inset-0 flex flex-col items-center justify-center rounded-xl border-2 border-gold bg-gradient-to-br from-panel-2 via-ink to-panel-2">
                <span className="text-5xl text-gold">★</span>
              </div>
              <div
                className={`bst-face bst-back absolute inset-0 overflow-hidden rounded-xl bg-panel-2 ${tier.key !== "common" ? "bst-shine" : ""}`}
                style={{ boxShadow: `0 0 ${tier.key === "legendary" ? 70 : tier.key === "epic" ? 50 : 30}px ${tier.color}` }}
              >
                {card.cardImage ? (
                  // eslint-disable-next-line @next/next/no-img-element -- product photos of any host
                  <img src={card.cardImage} alt={card.cardName ?? ""} className="h-full w-full object-contain" />
                ) : (
                  <span className="flex h-full items-center justify-center p-3 text-sm">{card.cardName}</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Sparks */}
        {stage === "shown" &&
          Array.from({ length: tier.sparks }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className="bst-spark pointer-events-none absolute bottom-48 left-1/2 z-20 size-2 rounded-full"
              style={{
                background: tier.color,
                ["--dx" as string]: `${Math.cos((i / tier.sparks) * Math.PI * 2) * (90 + (i % 3) * 30)}px`,
                ["--dy" as string]: `${Math.sin((i / tier.sparks) * Math.PI * 2) * (90 + (i % 4) * 25)}px`,
                animationDelay: `${(i % 5) * 40}ms`,
              }}
            />
          ))}

        {/* The pack: body plus a foil strip across the top that tears off */}
        <div className={`relative z-0 h-72 w-52 ${stage === "shaking" ? "bst-shake" : ""} ${stage === "rising" || stage === "shown" ? "bst-sink" : ""}`}>
          <div
            className={`absolute inset-x-0 top-0 z-10 h-10 rounded-t-xl border-2 border-b-0 border-gold bg-gradient-to-r from-gold via-gold-hi to-gold ${opened ? "bst-tear" : ""}`}
            style={{ clipPath: "polygon(0 0,100% 0,100% 80%,94% 100%,88% 80%,82% 100%,76% 80%,70% 100%,64% 80%,58% 100%,52% 80%,46% 100%,40% 80%,34% 100%,28% 80%,22% 100%,16% 80%,10% 100%,4% 80%,0 100%)" }}
          />
          <div className="absolute inset-x-0 top-8 bottom-0 flex flex-col items-center justify-center rounded-b-xl border-2 border-t-0 border-gold bg-gradient-to-br from-panel-2 via-ink to-panel-2 text-center">
            <span className="text-5xl text-gold drop-shadow-[0_0_12px_rgba(245,197,66,0.7)]">★</span>
            <span className="mt-2 font-display text-xl font-bold tracking-wide">BLACK STAR</span>
            <span className="text-sm text-soft">{tierName} pack</span>
            <span className="mt-6 text-[10px] tracking-[0.3em] text-muted">1 GRADED CARD</span>
          </div>
        </div>
      </div>

      {stage === "shown" && card ? (
        <div className="bst-pop flex flex-col items-center gap-1 text-center">
          {tier.label && (
            <span className="font-display text-2xl font-black tracking-widest" style={{ color: tier.color, textShadow: `0 0 18px ${tier.color}` }}>
              {tier.label}!
            </span>
          )}
          <p className="font-display text-xl font-bold">{card.cardName}</p>
          <p className="text-lg text-gold">Worth {result?.ok ? result.value : ""}</p>
          {demo ? (
            <button type="button" className="btn-ghost mt-2" onClick={() => setStage("idle")}>Rip another</button>
          ) : (
            <button type="button" className="btn-ghost mt-2" onClick={() => router.refresh()}>Done</button>
          )}
        </div>
      ) : (
        <button type="button" onClick={rip} disabled={stage !== "idle"} className="btn-gold min-w-40">
          {stage === "idle" ? "Rip it open" : "Ripping…"}
        </button>
      )}
      <button type="button" onClick={() => setMuted((m) => !m)} className="text-xs text-muted underline">
        {muted ? "Sound off" : "Sound on"}
      </button>
    </div>
  );
}
