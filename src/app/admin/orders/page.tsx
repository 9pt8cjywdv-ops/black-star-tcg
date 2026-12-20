import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { STATUS_LABELS } from "@/components/order-summary";
import { formatZar } from "@/lib/money";
import { getStore } from "@/lib/store";
import type { OrderStatus } from "@/lib/types";
import { OrderEditor } from "./order-editor";

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function AdminOrders({ searchParams }: { searchParams: Search }) {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">Orders</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <OrderList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function OrderList({ searchParams }: { searchParams: Search }) {
  await connection();
  const sp = await searchParams;
  const status = typeof sp.status === "string" && sp.status in STATUS_LABELS ? (sp.status as OrderStatus) : undefined;
  const orders = await getStore().listOrders({ status });

  return (
    <>
      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="/admin/orders" className={`rounded-lg border px-3 py-2 ${!status ? "border-gold text-gold" : "border-line"}`}>All</Link>
        {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((s) => (
          <Link key={s} href={`/admin/orders?status=${s}`} className={`rounded-lg border px-3 py-2 ${status === s ? "border-gold text-gold" : "border-line"}`}>
            {STATUS_LABELS[s]}
          </Link>
        ))}
      </div>
      {orders.length === 0 ? (
        <p className="text-muted">No orders here yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {orders.map((o) => (
            <details key={o.id} className="card p-4 open:border-muted">
              <summary className="flex cursor-pointer flex-wrap items-center gap-x-6 gap-y-1">
                <span className="font-semibold text-gold">{o.orderNumber}</span>
                <span className="text-soft">{o.customerName || o.email || "—"}</span>
                <span className="text-sm text-muted">{new Date(o.createdAt).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" })}</span>
                <span className="text-sm">{o.source === "auction" ? "Auction" : o.source === "pack" ? (o.shippingMethod === "collection" ? "Digital packs" : "Pack card to ship") : "Shop"}</span>
                <span className={`text-sm font-semibold ${o.status === "paid" ? "text-cyan" : ""}`}>{STATUS_LABELS[o.status]}</span>
                {o.fulfilmentNote?.startsWith("STOCK SHORT") && <span className="text-sm font-semibold text-danger">Stock short</span>}
                {o.donationCents > 0 && <span className="text-sm text-gold">+{formatZar(o.donationCents)} donation</span>}
                <span className="ml-auto font-display text-lg font-bold">{formatZar(o.totalCents)}</span>
              </summary>
              <div className="mt-4 grid gap-6 border-t border-line pt-4 md:grid-cols-2">
                <div className="flex flex-col gap-3 text-sm">
                  <ul className="flex flex-col gap-1">
                    {o.items.map((i) => (
                      <li key={i.id}>{i.quantity} × {i.name} — {formatZar(i.unitPriceCents * i.quantity)}</li>
                    ))}
                  </ul>
                  <div className="text-soft">
                    <div>{o.email} · {o.phone || "no phone"}</div>
                    <div>
                      {o.shippingMethod === "collection"
                        ? "Collection point"
                        : o.shippingAddress
                          ? [o.shippingAddress.service === "pudo" ? "Pudo locker:" : o.shippingAddress.service === "postnet" ? "PostNet:" : null, o.shippingAddress.line1, o.shippingAddress.line2, o.shippingAddress.suburb, o.shippingAddress.city, o.shippingAddress.province, o.shippingAddress.postalCode, o.shippingAddress.terminalId ? `locker ${o.shippingAddress.terminalId}` : null, o.shippingAddress.parcels].filter(Boolean).join(", ")
                          : "No delivery details yet"}
                    </div>
                    {o.paymentReference && <div>Payment: {o.paymentProvider} {o.paymentReference}</div>}
                  </div>
                </div>
                <OrderEditor order={{ id: o.id, status: o.status, trackingNumber: o.trackingNumber, fulfilmentNote: o.fulfilmentNote }} />
              </div>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
