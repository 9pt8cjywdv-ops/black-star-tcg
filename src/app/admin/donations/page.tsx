import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CHARITY, s18aReady } from "@/lib/business";
import { formatZar } from "@/lib/money";
import { listS18aRequests } from "@/lib/s18a";
import { getStore } from "@/lib/store";
import { IssueButton } from "./issue-button";

const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg", day: "numeric", month: "short", year: "numeric" }) : "—";

export default function AdminDonations() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Donations to {CHARITY.name}</h1>
        <a href="/admin/donations/export" className="btn-ghost">Download IT3(d) list (CSV)</a>
      </div>
      {!s18aReady() && (
        <p className="rounded-xl border border-danger/50 bg-panel p-4 text-sm text-soft">
          Section 18A certificates can&apos;t be issued yet: {CHARITY.name}&apos;s registered name, address and Section 18A (PBO) reference number
          still need to be added to the site.
        </p>
      )}
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <List />
      </Suspense>
    </div>
  );
}

async function List() {
  await connection();
  const [orders, requests] = await Promise.all([getStore().listOrders(), listS18aRequests()]);
  const paid = orders.filter((o) => o.donationCents > 0 && (o.status === "paid" || o.status === "fulfilled"));
  const total = paid.reduce((n, o) => n + o.donationCents, 0);
  if (!paid.length) return <p className="text-muted">No paid donations yet.</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="font-semibold">{formatZar(total)} donated over {paid.length} {paid.length === 1 ? "order" : "orders"}</p>
      {paid.map((o) => {
        const r = requests.get(o.id);
        return (
          <div key={o.id} className="card flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
            <span className="font-semibold text-gold">{o.orderNumber}</span>
            <span>{r?.donorName ?? o.customerName}</span>
            <span className="text-muted">{date(o.paidAt)}</span>
            <span className="font-display text-lg font-bold">{formatZar(o.donationCents)}</span>
            {r ? (
              <span className="ml-auto flex flex-wrap items-center gap-3">
                {r.receiptNumber && (
                  <Link href={`/admin/donations/${o.id}/certificate`} className="text-gold underline">
                    {r.receiptNumber}
                  </Link>
                )}
                {r.emailedAt && <span className="text-cyan">Emailed {date(r.emailedAt)}</span>}
                <IssueButton orderId={o.id} issued={Boolean(r.receiptNumber)} disabled={!s18aReady()} />
              </span>
            ) : (
              <span className="ml-auto text-muted">No certificate asked for</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
