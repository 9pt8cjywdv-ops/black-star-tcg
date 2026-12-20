import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { lotPhase } from "@/lib/auction-rules";
import { formatZar } from "@/lib/money";
import { getStore } from "@/lib/store";
import { SettleButton } from "./settle-button";

export default function AdminHome() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  await connection();
  const store = getStore();
  const [orders, products, lots] = await Promise.all([
    store.listOrders(),
    store.listProducts({ view: "all", includeInactive: true }),
    store.listLots({ includeDrafts: true }),
  ]);
  const preorders = await store.listProducts({ view: "preorders", includeInactive: true });
  // Digital pack purchases have nothing to ship.
  const toShip = orders.filter((o) => o.status === "paid" && !(o.source === "pack" && o.shippingMethod === "collection"));
  const unpaid = orders.filter((o) => o.status === "pending_payment");
  const stockIssues = orders.filter((o) => o.fulfilmentNote?.startsWith("STOCK SHORT"));
  const lowStock = [...products, ...preorders].filter((p) => p.isActive && p.stock <= 2);
  const paidOrders = orders.filter((o) => o.status === "paid" || o.status === "fulfilled");
  // Donations are collected for Limitless Tomorrow, so they're not shop revenue.
  const donated = paidOrders.reduce((n, o) => n + o.donationCents, 0);
  const revenue = paidOrders.reduce((n, o) => n + o.totalCents, 0) - donated;
  const closed = lots.filter((l) => l.status === "published" && lotPhase(l) === "ended");

  const tiles: [string, string, string][] = [
    ["To ship", String(toShip.length), "/admin/orders?status=paid"],
    ["Awaiting payment", String(unpaid.length), "/admin/orders?status=pending_payment"],
    ["Paid revenue", formatZar(revenue), "/admin/orders"],
    ["Donations collected", formatZar(donated), "/admin/donations"],
    ["Live lots", String(lots.filter((l) => lotPhase(l) === "live").length), "/admin/auctions"],
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        {tiles.map(([label, value, href]) => (
          <Link key={label} href={href} className="card flex flex-col gap-1 p-5 hover:border-gold">
            <span className="text-sm text-muted">{label}</span>
            <span className="font-display text-3xl font-bold">{value}</span>
          </Link>
        ))}
      </div>

      {stockIssues.length > 0 && (
        <section className="rounded-2xl border border-danger/50 bg-panel p-5">
          <h2 className="font-semibold text-danger">Paid orders with stock problems</h2>
          <ul className="mt-2 text-sm text-soft">
            {stockIssues.map((o) => (
              <li key={o.id}>{o.orderNumber}: {o.fulfilmentNote}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="font-semibold">Auction settling</h2>
          <p className="text-sm text-muted">
            {closed.length} closed lot{closed.length === 1 ? "" : "s"} waiting. This also runs automatically on a schedule.
          </p>
        </div>
        <SettleButton />
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-bold">Low stock</h2>
        {lowStock.length === 0 ? (
          <p className="text-muted">Nothing is running low.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-[15px]">
            {lowStock.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/products/${p.id}`} className="text-gold underline">{p.name}</Link>{" "}
                <span className="text-muted">— {p.stock} left</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
