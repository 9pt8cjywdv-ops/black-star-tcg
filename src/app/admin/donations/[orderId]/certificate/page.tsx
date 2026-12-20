import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { certificateHtml, getS18aRequest } from "@/lib/s18a";
import { getStore } from "@/lib/store";

/** Printable copy of an issued certificate (print or save as PDF from the browser). */
export default function CertificatePage({ params }: { params: Promise<{ orderId: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Certificate params={params} />
    </Suspense>
  );
}

async function Certificate({ params }: { params: Promise<{ orderId: string }> }) {
  await connection();
  await requireAdmin();
  const { orderId } = await params;
  const [order, r] = await Promise.all([getStore().getOrder(orderId), getS18aRequest(orderId)]);
  if (!order || !r?.receiptNumber) notFound();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">Use your browser&apos;s Print to save this as a PDF.</p>
      <div className="rounded-xl bg-white p-6" dangerouslySetInnerHTML={{ __html: certificateHtml(order, r) }} />
    </div>
  );
}
