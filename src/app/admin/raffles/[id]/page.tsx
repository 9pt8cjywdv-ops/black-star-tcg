import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatZar } from "@/lib/money";
import { getRaffle, listRaffleEntries, rafflePhase } from "@/lib/raffles";
import { isoToSastInput } from "@/lib/sast";
import { getStore } from "@/lib/store";
import { DrawButton } from "../draw-button";
import { RaffleForm } from "../raffle-form";

export default function EditRaffle({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Body params={params} />
      </Suspense>
    </div>
  );
}

const sast = (iso: string) =>
  new Date(iso).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });

async function Body({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const raffle = await getRaffle(id);
  if (!raffle) notFound();
  const entries = await listRaffleEntries(id);
  const phase = rafflePhase(raffle);
  const products = (await getStore().listProducts({})).filter((p) => p.isActive);
  const winner = raffle.winnerTicket
    ? entries.find((e) => raffle.winnerTicket! >= e.firstTicket && raffle.winnerTicket! <= e.lastTicket)
    : null;
  return (
    <>
      <h1 className="font-display text-3xl font-bold">{raffle.title}</h1>

      <section className="card flex flex-col gap-3 p-6">
        <h2 className="font-display text-xl font-bold">Draw</h2>
        {phase === "drawn" && winner ? (
          <div className="flex flex-col gap-1">
            <p>
              Winning ticket <strong>{raffle.winnerTicket}</strong> of {raffle.totalTickets}, drawn {raffle.drawnAt ? sast(raffle.drawnAt) : ""}.
            </p>
            <p className="text-lg">
              Winner: <strong className="text-gold">{winner.customerName}</strong> · {winner.email} · order {winner.orderNumber ?? "—"}
            </p>
            <p className="text-sm text-muted">Contact them, and ship the prize free. The raffle page shows them as {raffle.winnerDisplay}.</p>
          </div>
        ) : phase === "closed" ? (
          <>
            <p className="text-soft">Entries closed with {raffle.totalTickets} entries from {raffle.entrants} orders. Draw with your independent person present.</p>
            {raffle.totalTickets > 0 ? <DrawButton raffleId={raffle.id} total={raffle.totalTickets} /> : <p className="text-muted">No entries to draw from.</p>}
          </>
        ) : phase === "cancelled" ? (
          <p className="text-muted">Cancelled.</p>
        ) : (
          <p className="text-soft">
            {phase === "open" ? "Taking entries" : "Opens"} until {sast(raffle.endsAt)}. The draw button appears after it closes. So far: {raffle.totalTickets} entries from {raffle.entrants} orders.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold">Entries</h2>
          {entries.length > 0 && (
            <a href={`/admin/raffles/${raffle.id}/entries`} className="btn-ghost">Download entry list (CSV)</a>
          )}
        </div>
        {entries.length === 0 ? (
          <p className="text-muted">No entries yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-panel text-muted">
                <tr>
                  {["Tickets", "Name", "Email", "Order", "Spend", "Entered"].map((h) => (
                    <th key={h} className="p-3 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className={`border-t border-line ${winner?.id === e.id ? "bg-gold/10" : ""}`}>
                    <td className="p-3">{e.firstTicket === e.lastTicket ? e.firstTicket : `${e.firstTicket}–${e.lastTicket}`} ({e.tickets})</td>
                    <td className="p-3">{e.customerName}</td>
                    <td className="p-3">{e.email}</td>
                    <td className="p-3">{e.orderNumber ?? "—"}</td>
                    <td className="p-3">{formatZar(e.spendCents)}</td>
                    <td className="p-3">{sast(e.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex max-w-3xl flex-col gap-3">
        <h2 className="font-display text-xl font-bold">Edit</h2>
        <RaffleForm
          raffle={raffle}
          products={products.map((p) => ({ id: p.id, name: p.name }))}
          times={{ startsAt: isoToSastInput(raffle.startsAt), endsAt: isoToSastInput(raffle.endsAt) }}
        />
      </section>
    </>
  );
}
