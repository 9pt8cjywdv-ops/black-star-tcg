import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatZar } from "@/lib/money";
import { getStore } from "@/lib/store";
import { RipPack } from "../mine/rip-button";

export const metadata: Metadata = { title: "Pack rip preview", robots: { index: false } };

const PICKS = {
  legendary: { label: "Legendary (R10,000+)", min: 1_000_000, max: Infinity },
  epic: { label: "Epic (R5,000+)", min: 500_000, max: 1_000_000 },
  rare: { label: "Rare (R1,000+)", min: 100_000, max: 500_000 },
  common: { label: "Common", min: 0, max: 100_000 },
} as const;
type Pick = keyof typeof PICKS;

/** Shows the pack reveal with a real card from stock, without opening or charging anything. */
export default function PackPreview({ searchParams }: { searchParams: Promise<{ pick?: string }> }) {
  return (
    <div className="container-bst flex flex-col items-center gap-6 pt-10 pb-16 text-center">
      <div>
        <span className="eyebrow text-gold">Preview</span>
        <h1 className="mt-2 font-display text-3xl font-bold">This is what a customer sees</h1>
        <p className="mt-2 text-sm text-muted">Nothing is opened or charged here. The bigger the pull, the bigger the moment.</p>
      </div>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Demo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Demo({ searchParams }: { searchParams: Promise<{ pick?: string }> }) {
  await connection();
  const raw = (await searchParams).pick;
  const pick: Pick = raw && raw in PICKS ? (raw as Pick) : "legendary";
  const range = PICKS[pick];
  const cards = (await getStore().listProducts({ view: "all" }))
    .filter((p) => (p.type === "graded" || p.type === "single") && p.imageUrl)
    .sort((a, b) => b.priceCents - a.priceCents);
  const card = cards.find((c) => c.priceCents >= range.min && c.priceCents < range.max) ?? cards[0];
  return (
    <>
      <nav aria-label="Pull to preview" className="flex flex-wrap justify-center gap-2">
        {(Object.keys(PICKS) as Pick[]).map((k) => (
          <Link
            key={k}
            href={`/packs/preview?pick=${k}`}
            className={`rounded-xl border px-3 py-1.5 text-sm font-semibold ${k === pick ? "border-gold bg-gold text-ink" : "border-line text-soft"}`}
          >
            {PICKS[k].label}
          </Link>
        ))}
      </nav>
      <RipPack
        key={pick}
        openingId="preview"
        tierName="Gold"
        demo={card ? { name: card.name, image: card.imageUrl, value: formatZar(card.priceCents), valueCents: card.priceCents } : { name: "A graded slab", image: null, value: "R5,000", valueCents: 500_000 }}
      />
    </>
  );
}
