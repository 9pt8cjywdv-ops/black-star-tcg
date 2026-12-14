import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductImage } from "@/components/product-image";
import { getCurrentUser } from "@/lib/auth";
import { buildLotView } from "@/lib/lot-view";
import { getStore } from "@/lib/store";
import { LiveLot } from "./live-lot";

export const metadata: Metadata = { title: "Auction lot" };

type Params = Promise<{ id: string }>;

export default function LotPage({ params }: { params: Params }) {
  return (
    <div className="container-bst pt-8 pb-12">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/" className="text-gold underline">Home</Link> /{" "}
        <Link href="/auctions" className="text-gold underline">Auction house</Link>
      </nav>
      <Suspense fallback={<p className="mt-8 text-muted">Loading lot…</p>}>
        <LotContent params={params} />
      </Suspense>
    </div>
  );
}

async function LotContent({ params }: { params: Params }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [lot, user] = await Promise.all([getStore().getLot(id), getCurrentUser()]);
  if (!lot || lot.status === "draft" || lot.status === "cancelled") notFound();
  const view = await buildLotView(lot, user?.id ?? null);

  return (
    <div className="mt-6 flex flex-wrap gap-10">
      <div className="relative aspect-[4/5] max-w-[520px] flex-[1_1_420px] overflow-hidden rounded-3xl border border-line bg-panel">
        <ProductImage src={lot.imageUrl} alt={lot.title} sizes="(max-width: 900px) 100vw, 520px" priority />
      </div>
      <div className="flex flex-[1_1_440px] flex-col gap-5">
        <span className="text-sm text-muted">Lot {lot.lotNumber}</span>
        <h1 className="font-display text-3xl leading-tight font-bold md:text-4xl">{lot.title}</h1>
        {lot.description && <p className="leading-relaxed text-soft">{lot.description}</p>}
        <LiveLot initial={view} signedIn={Boolean(user)} />
      </div>
    </div>
  );
}
