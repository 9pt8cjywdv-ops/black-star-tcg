import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { lotPhase } from "@/lib/auction-rules";
import { formatZar } from "@/lib/money";
import { getStore } from "@/lib/store";
import { SettleButton } from "../settle-button";

const PHASE_LABEL = { draft: "Draft", upcoming: "Upcoming", live: "Live", ended: "Closed, not settled", settled: "Settled", cancelled: "Cancelled" };

export default function AdminAuctions() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Auction lots</h1>
        <div className="flex flex-wrap items-start gap-3">
          <SettleButton />
          <Link href="/admin/auctions/new" className="btn-gold">Add lot</Link>
        </div>
      </div>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <LotTable />
      </Suspense>
    </div>
  );
}

async function LotTable() {
  await connection();
  const lots = await getStore().listLots({ includeDrafts: true });
  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-panel text-muted">
          <tr>
            {["Lot", "Title", "Status", "Bids", "Current / start", "Closes (SAST)"].map((h) => (
              <th key={h} className="p-3 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lots.map((l) => (
            <tr key={l.id} className="border-t border-line">
              <td className="p-3">{l.lotNumber}</td>
              <td className="p-3">
                <Link href={`/admin/auctions/${l.id}`} className="font-semibold text-gold underline">{l.title}</Link>
              </td>
              <td className="p-3">{PHASE_LABEL[lotPhase(l)]}</td>
              <td className="p-3">{l.bidCount}</td>
              <td className="p-3">{formatZar(l.currentBidCents ?? l.startingBidCents)}</td>
              <td className="p-3">{new Date(l.endsAt).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
