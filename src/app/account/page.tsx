import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { STATUS_LABELS } from "@/components/order-summary";
import { requireUser } from "@/lib/auth";
import { formatZar } from "@/lib/money";
import { getStore } from "@/lib/store";
import { signOut } from "../login/actions";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountPage() {
  return (
    <div className="container-bst max-w-4xl pt-8 pb-12">
      <Suspense fallback={<p className="text-muted">Loading your account…</p>}>
        <AccountContent />
      </Suspense>
    </div>
  );
}

async function AccountContent() {
  const user = await requireUser("/account");
  const orders = await getStore().listOrdersForUser(user.id);
  const toPay = orders.filter((o) => o.status === "pending_payment");

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow text-cyan">Signed in as {user.email}</span>
          <h1 className="mt-2 font-display text-4xl font-bold">Hi {user.name}</h1>
        </div>
        <form action={signOut}>
          <button className="btn-ghost">Sign out</button>
        </form>
      </div>

      {toPay.length > 0 && (
        <section className="rounded-2xl border border-gold/50 bg-panel p-6">
          <h2 className="font-display text-xl font-bold">Waiting for payment</h2>
          <p className="mt-1 text-sm text-soft">Auction wins must be paid within 48 hours of the lot closing.</p>
          <ul className="mt-4 flex flex-col gap-3">
            {toPay.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  {o.orderNumber} · {o.items[0]?.name}
                </span>
                <Link href={`/checkout/pay/${o.id}`} className="btn-gold">Pay {formatZar(o.totalCents)}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-4 font-display text-2xl font-bold">Your orders</h2>
        {orders.length === 0 ? (
          <p className="text-muted">
            No orders yet. <Link href="/shop" className="text-gold underline">Start shopping</Link>
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-panel text-muted">
                <tr>
                  <th className="p-3 font-semibold">Order</th>
                  <th className="p-3 font-semibold">Date</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold">Tracking</th>
                  <th className="p-3 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t border-line">
                    <td className="p-3">
                      <Link href={`/checkout/success/${o.id}`} className="text-gold underline">{o.orderNumber}</Link>
                    </td>
                    <td className="p-3">{new Date(o.createdAt).toLocaleDateString("en-ZA")}</td>
                    <td className="p-3">{STATUS_LABELS[o.status]}</td>
                    <td className="p-3">{o.trackingNumber ?? "—"}</td>
                    <td className="p-3 text-right font-semibold">{formatZar(o.totalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
