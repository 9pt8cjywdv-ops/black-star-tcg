import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatZar } from "@/lib/money";
import { listRaffles, rafflePhase } from "@/lib/raffles";

const LABEL = { upcoming: "Upcoming", open: "Taking entries", closed: "Closed, ready to draw", drawn: "Drawn", cancelled: "Cancelled" };
const sast = (iso: string) =>
  new Date(iso).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function AdminRaffles() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Raffles</h1>
        <Link href="/admin/raffles/new" className="btn-gold">Add raffle</Link>
      </div>
      <p className="max-w-3xl text-sm text-muted">
        Paid orders earn one entry per R500 of products while a raffle is open. After it closes, open the raffle, have your
        independent person present, and press Draw the winner. Download the entry list for their records.
      </p>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Table />
      </Suspense>
    </div>
  );
}

async function Table() {
  await connection();
  const raffles = await listRaffles({ includeCancelled: true });
  if (!raffles.length) return <p className="text-muted">No raffles yet. Add this month&apos;s prize to get started.</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-panel text-muted">
          <tr>
            {["Prize", "Status", "Opens", "Closes", "Entries", "Value", "Winner"].map((h) => (
              <th key={h} className="p-3 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {raffles.map((r) => (
            <tr key={r.id} className="border-t border-line">
              <td className="p-3"><Link href={`/admin/raffles/${r.id}`} className="font-semibold text-gold underline">{r.title}</Link></td>
              <td className="p-3">{LABEL[rafflePhase(r)]}</td>
              <td className="p-3">{sast(r.startsAt)}</td>
              <td className="p-3">{sast(r.endsAt)}</td>
              <td className="p-3">{r.totalTickets} ({r.entrants} orders)</td>
              <td className="p-3">{r.prizeValueCents ? formatZar(r.prizeValueCents) : "—"}</td>
              <td className="p-3">{r.winnerDisplay ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
