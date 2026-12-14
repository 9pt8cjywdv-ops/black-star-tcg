import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { OrderSummary } from "@/components/order-summary";
import { getCurrentUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { getStore } from "@/lib/store";
import { completeTestPayment } from "../../actions";
import { ShippingForm } from "./shipping-form";

export const metadata: Metadata = { title: "Payment", robots: { index: false } };

type Params = Promise<{ orderId: string }>;

export default function PayPage({ params }: { params: Params }) {
  return (
    <div className="container-bst max-w-3xl pt-8 pb-12">
      <Suspense fallback={<p className="text-muted">Loading your order…</p>}>
        <PayContent params={params} />
      </Suspense>
    </div>
  );
}

async function PayContent({ params }: { params: Params }) {
  const { orderId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) notFound();
  const order = await getStore().getOrder(orderId);
  if (!order) notFound();
  if (order.source === "auction") {
    const user = await getCurrentUser();
    if (!user) redirect(`/login?next=/checkout/pay/${orderId}`);
    if (user.id !== order.userId) notFound();
  }
  if (order.status !== "pending_payment") redirect(`/checkout/success/${orderId}`);

  const needsShipping = order.shippingMethod === null;
  const pay = completeTestPayment.bind(null, order.id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <span className="eyebrow text-cyan">Order {order.orderNumber}</span>
        <h1 className="mt-2 font-display text-4xl font-bold">{needsShipping ? "Delivery details" : "Payment"}</h1>
      </div>
      <div className="card p-6">
        <OrderSummary order={order} />
      </div>
      {needsShipping ? (
        <ShippingForm orderId={order.id} defaultName={order.customerName} />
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
