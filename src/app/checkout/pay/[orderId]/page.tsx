import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { OrderSummary } from "@/components/order-summary";
import { getCurrentUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { getStore } from "@/lib/store";
import { livePaymentsReady } from "@/lib/payments";
import { confirmYocoOrder } from "@/lib/payments/yoco";
import { completeTestPayment, startOrderPayment } from "../../actions";
import { ShippingForm } from "./shipping-form";

export const metadata: Metadata = { title: "Payment", robots: { index: false } };

type Params = Promise<{ orderId: string }>;
type Search = Promise<{ cancelled?: string; failed?: string }>;

export default function PayPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <div className="container-bst max-w-3xl pt-8 pb-12">
      <Suspense fallback={<p className="text-muted">Loading your order…</p>}>
        <PayContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function PayContent({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { orderId } = await params;
  const { cancelled, failed } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) notFound();
  const found = await getStore().getOrder(orderId);
  if (!found) notFound();
  // If they paid and then came back here, Yoco knows.
  const order = await confirmYocoOrder(found);
  if (order.source === "auction" || order.source === "pack") {
    const user = await getCurrentUser();
    if (!user) redirect(`/login?next=/checkout/pay/${orderId}`);
    if (user.id !== order.userId) notFound();
  }
  if (order.status !== "pending_payment") redirect(`/checkout/success/${orderId}`);

  const needsShipping = order.shippingMethod === null;
  const pay = completeTestPayment.bind(null, order.id);
  const payLive = startOrderPayment.bind(null, order.id);
  const live = livePaymentsReady();
  const gateway = config.paymentProvider === "payfast" ? "PayFast" : "Yoco";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <span className="eyebrow text-cyan">Order {order.orderNumber}</span>
        <h1 className="mt-2 font-display text-4xl font-bold">{needsShipping ? "Delivery details" : "Payment"}</h1>
      </div>
      <div className="card p-6">
        <OrderSummary order={order} />
      </div>
      {(cancelled || failed) && !needsShipping && (
        <p role="alert" className="rounded-xl border border-danger/50 bg-panel p-4 text-soft">
          {failed ? "The payment didn't go through. No money was taken. You can try again." : "Payment was cancelled. Your order is saved, so you can pay whenever you're ready."}
        </p>
      )}
      {needsShipping ? (
        <ShippingForm orderId={order.id} defaultName={order.customerName} />
      ) : live ? (
        <form action={payLive} className="card flex flex-col gap-4 p-6">
          <p className="text-soft">
            You&apos;ll pay on {gateway}&apos;s secure page
            {gateway === "PayFast" ? " by card, Apple Pay, Google Pay, instant EFT or Capitec Pay" : " by card, Apple Pay or Google Pay"}, then come
            straight back here.
          </p>
          <button type="submit" className="btn-gold h-13 text-base">Pay securely with {gateway}</button>
        </form>
      ) : config.allowMockPayments ? (
        <form action={pay} className="card flex flex-col gap-4 border-cyan-deep p-6">
          <p className="text-soft">
            <strong className="text-text">Test payment.</strong> No live gateway is connected yet, so no money moves. Connect
            PayFast, Yoco or Ozow before launch.
          </p>
          <button type="submit" className="btn-gold h-13 text-base">Complete test payment</button>
        </form>
      ) : (
        <div className="card p-6 text-soft">Payments are not available right now. Please contact us to complete this order.</div>
      )}
    </div>
  );
}
