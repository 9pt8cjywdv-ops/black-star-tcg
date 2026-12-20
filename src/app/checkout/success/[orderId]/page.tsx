import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderSummary, STATUS_LABELS } from "@/components/order-summary";
import { confirmYocoOrder } from "@/lib/payments/yoco";
import { getStore } from "@/lib/store";
import { ClearCart } from "./clear-cart";
import { WaitForPayment } from "./wait-for-payment";

export const metadata: Metadata = { title: "Order confirmed", robots: { index: false } };

type Params = Promise<{ orderId: string }>;

export default function SuccessPage({ params }: { params: Params }) {
  return (
    <div className="container-bst max-w-3xl pt-8 pb-12">
      <Suspense fallback={<p className="text-muted">Loading your order…</p>}>
        <SuccessContent params={params} />
      </Suspense>
    </div>
  );
}

async function SuccessContent({ params }: { params: Params }) {
  const { orderId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) notFound();
  const found = await getStore().getOrder(orderId);
  if (!found) notFound();
  // Back from Yoco: ask Yoco directly rather than trusting the return link.
  const order = await confirmYocoOrder(found);
  const paid = order.status !== "pending_payment";
  // Pack purchases have nothing to ship: the packs are waiting to be ripped.
  const packBuy = order.source === "pack" && order.shippingMethod === "collection";
  return (
    <div className="flex flex-col gap-6">
      {paid && order.source === "shop" && <ClearCart />}
      {!paid && order.paymentProvider === "payfast" && <WaitForPayment />}
      <div>
        <span className="eyebrow text-cyan">Order {order.orderNumber} · {STATUS_LABELS[order.status]}</span>
        <h1 className="mt-2 font-display text-4xl font-bold">{paid ? "Thank you, your order is in." : "Payment not completed yet"}</h1>
        <p className="mt-3 text-soft">
          {paid && packBuy
            ? "Your packs are ready to rip."
            : paid
            ? `We'll email ${order.email || "you"} when it ships. Orders leave within 24–48 hours.`
            : order.paymentProvider === "yoco" || order.paymentProvider === "payfast"
              ? "Confirming your payment. This usually takes a few seconds and the page updates by itself."
              : "Your order is saved. You can finish paying from the link below."}
        </p>
      </div>
      <div className="card p-6">
        <OrderSummary order={order} />
      </div>
      <div className="flex flex-wrap gap-3">
        {!paid && <Link href={`/checkout/pay/${order.id}`} className="btn-gold">Finish payment</Link>}
        {paid && order.source === "pack" && <Link href="/packs/mine" className="btn-gold">{packBuy ? "Rip your packs" : "Your cards"}</Link>}
        <Link href="/shop" className="btn-ghost">Keep shopping</Link>
      </div>
    </div>
  );
}
