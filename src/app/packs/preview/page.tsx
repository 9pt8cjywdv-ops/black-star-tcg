import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatZar } from "@/lib/money";
import { getStore } from "@/lib/store";
import { RipPack } from "../mine/rip-button";

export const metadata: Metadata = { title: "Pack rip preview", robots: { index: false } };

/** Shows the pack reveal with a real slab, without opening or charging anything. */
export default function PackPreview() {
  return (
    <div className="container-bst flex flex-col items-center gap-6 pt-10 pb-16 text-center">
      <div>
        <span className="eyebrow text-gold">Preview</span>
        <h1 className="mt-2 font-display text-3xl font-bold">This is what a customer sees</h1>
        <p className="mt-2 text-sm text-muted">Nothing is opened or charged here.</p>
      </div>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Demo />
      </Suspense>
    </div>
  );
}

async function Demo() {
  await connection();
  const slabs = (await getStore().listProducts({ view: "all" })).filter((p) => p.type === "graded" && p.imageUrl);
  const card = slabs.sort((a, b) => b.priceCents - a.priceCents)[0];
  return (
    <RipPack
      openingId="preview"
      tierName="Gold"
      demo={card ? { name: card.name, image: card.imageUrl, value: formatZar(card.priceCents) } : { name: "A graded slab", image: null, value: "R5,000" }}
    />
  );
}
