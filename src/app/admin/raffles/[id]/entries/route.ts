import { requireAdmin } from "@/lib/auth";
import { getRaffle, listRaffleEntries } from "@/lib/raffles";

const csv = (v: string | number | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;

/** Entry list for the independent person overseeing the draw. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const raffle = await getRaffle(id);
  if (!raffle) return new Response("Not found", { status: 404 });
  const entries = await listRaffleEntries(id);
  const rows = [
    ["First ticket", "Last ticket", "Tickets", "Name", "Email", "Order", "Spend (R)", "Entered (UTC)"],
    ...entries.map((e) => [e.firstTicket, e.lastTicket, e.tickets, e.customerName, e.email, e.orderNumber, (e.spendCents / 100).toFixed(2), e.createdAt]),
  ];
  if (raffle.status === "drawn") rows.push([], ["Winning ticket", raffle.winnerTicket, "of", raffle.totalTickets, "Drawn (UTC)", raffle.drawnAt]);
  const body = rows.map((r) => r.map((c) => csv(c as string | number | null)).join(",")).join("\r\n");
  const name = raffle.title.replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, "-") || "raffle";
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="raffle-entries-${name}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
