import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { formatZar } from "@/lib/money";
import { payfastConfigured, payfastFormFields } from "@/lib/payments/payfast";
import { getStore } from "@/lib/store";
import { AutoSubmit } from "./auto-submit";

export const metadata: Metadata = { title: "Redirecting to PayFast", robots: { index: false } };

type Params = Promise<{ orderId: string }>;

export default function PayfastRedirectPage({ params }: { params: Params }) {
  return (
    <div className="container-bst max-w-xl pt-16 pb-16">
      <Suspense fallback={<p className="text-muted">Preparing your payment…</p>}>
        <Redirect params={params} />
      </Suspense>
    </div>
  );
}

async function Redirect({ params }: { params: Params }) {
  const { orderId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) notFound();
  const order = await getStore().getOrder(orderId);
  if (!order) notFound();
  if (order.source === "auction" || order.source === "pack") {
    const user = await getCurrentUser();
    if (!user) redirect(`/login?next=/checkout/pay/${orderId}`);
    if (user.id !== order.userId) notFound();
  }
  if (order.status !== "pending_payment") redirect(`/checkout/success/${orderId}`);
  if (!order.shippingMethod || !payfastConfigured()) redirect(`/checkout/pay/${orderId}`);

  const { action, fields } = payfastFormFields(order);
  return (
    <div className="card flex flex-col items-center gap-4 p-8 text-center">
      <span className="eyebrow text-cyan">Order {order.orderNumber}</span>
      <h1 className="font-display text-3xl font-bold">Taking you to PayFast…</h1>
      <p className="text-soft">You&apos;ll pay {formatZar(order.totalCents)} on PayFast&apos;s secure page, then come straight back here.</p>
      <AutoSubmit action={action} fields={fields} />
    </div>
  );
}
