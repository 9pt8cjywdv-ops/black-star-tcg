import { connection } from "next/server";
import { Suspense } from "react";
import { listSellRequests, SELL_STATUSES, SELL_WANTS } from "@/lib/sell";
import { setSellStatusAction } from "./actions";

const date = (iso: string) =>
  new Date(iso).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function AdminSell() {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">Sell requests</h1>
      <p className="max-w-3xl text-sm text-muted">People who filled in the Sell your cards form. Reply by email, then set the status.</p>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <List />
      </Suspense>
    </div>
  );
}

async function List() {
  await connection();
  const rows = await listSellRequests();
  if (!rows.length) return <p className="text-muted">No sell requests yet.</p>;
  return (
    <div className="flex flex-col gap-3">
      {rows.map((r) => (
        <article key={r.id} className="card flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="font-semibold">{r.name}</span>{" "}
              <a href={`mailto:${r.email}`} className="text-gold underline">{r.email}</a>
              {r.phone && <span className="text-muted"> · {r.phone}</span>}
            </div>
            <span className="text-sm text-muted">{date(r.createdAt)} · wants {SELL_WANTS[r.wants]}</span>
          </div>
          <p className="whitespace-pre-wrap text-sm text-soft">{r.cards}</p>
          {r.photoUrls.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {r.photoUrls.map((u) => (
                <a key={u} href={u} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- customer uploads of unknown size */}
                  <img src={u} alt="" className="h-24 w-24 rounded-lg object-cover" />
                </a>
              ))}
            </div>
          )}
          <form action={setSellStatusAction.bind(null, r.id)} className="flex items-center gap-2">
            <select name="status" defaultValue={r.status} className="field w-auto py-1.5">
              {Object.entries(SELL_STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button type="submit" className="btn-ghost py-1.5">Save</button>
          </form>
        </article>
      ))}
    </div>
  );
}
