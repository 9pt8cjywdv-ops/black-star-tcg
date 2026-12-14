import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { LotCard } from "@/components/lot-card";
import { lotPhase } from "@/lib/auction-rules";
import { getStore } from "@/lib/store";

export const metadata: Metadata = { title: "Auction house" };

export default function AuctionsPage() {
  return (
    <div className="container-bst pt-8 pb-12">
      <span className="eyebrow text-cyan">Auction house · weekly lots</span>
      <h1 className="mt-2 font-display text-4xl font-bold md:text-5xl">Bid live. Lots close Friday from 19:30.</h1>
      <p className="mt-3 max-w-2xl text-soft">
        No reserves. A bid in the last 2 minutes extends the lot by 2 minutes, so nobody gets sniped. Winners pay within
        48 hours. <Link href="/policies/auctions" className="text-gold underline">Auction rules</Link>
      </p>
      <Suspense fallback={<p className="mt-8 text-muted">Loading lots…</p>}>
        <Lots />
      </Suspense>
    </div>
  );
}

async function Lots() {
  await connection();
  const lots = await getStore().listLots({ includeDrafts: false });
  const live = lots.filter((l) => ["live", "upcoming"].includes(lotPhase(l)));
  const closed = lots.filter((l) => ["ended", "settled"].includes(lotPhase(l))).slice(-6).reverse();
  return (
    <>
      <h2 className="mt-10 mb-4 font-display text-2xl font-bold">Live lots</h2>
      {live.length === 0 ? (
        <p className="text-muted">No live lots right now. New lots go up every week.</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-4">
          {live.map((l) => (
            <LotCard key={l.id} lot={l} />
          ))}
        </div>
      )}
      {closed.length > 0 && (
        <>
          <h2 className="mt-12 mb-4 font-display text-2xl font-bold">Finished auctions</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-4 opacity-80">
            {closed.map((l) => (
              <LotCard key={l.id} lot={{ ...l, status: "settled" }} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
