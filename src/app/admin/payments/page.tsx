import { connection } from "next/server";
import { Suspense } from "react";
import { config, isSupabaseConfigured } from "@/lib/config";
import { isLiveKey, YOCO_WEBHOOK_SECRET_SETTING } from "@/lib/payments/yoco";
import { getStore } from "@/lib/store";
import { ConnectWebhookButton, RecheckButton } from "./payment-buttons";

export default function PaymentsPage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Payments />
    </Suspense>
  );
}

function Row({ label, ok, children }: { label: string; ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className={ok ? "text-cyan" : "text-danger"}>{ok ? "✓" : "✗"}</span>
      <div>
        <span className="font-semibold">{label}</span>
        <p className="text-sm text-soft">{children}</p>
      </div>
    </li>
  );
}

async function Payments() {
  await connection();
  const providerOn = config.paymentProvider === "yoco";
  const hasKey = Boolean(config.yocoSecretKey);
  const live = isLiveKey();
  const webhook = Boolean(config.yocoWebhookSecret) || (isSupabaseConfigured && Boolean(await getStore().getSetting(YOCO_WEBHOOK_SECRET_SETTING)));
  const ready = providerOn && hasKey;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Payments</h1>
        <p className="mt-2 text-soft">Yoco takes card, Apple Pay and Google Pay on its secure page. Orders are marked paid only when Yoco confirms.</p>
      </div>

      <ul className="card flex flex-col gap-4 p-6">
        <Row label="Yoco secret key" ok={hasKey}>
          {hasKey
            ? live ? "Live key: real money." : "Test key: no real money moves. Use Yoco's test cards."
            : "Add YOCO_SECRET_KEY in Vercel → Settings → Environment Variables, then redeploy."}
        </Row>
        <Row label="Yoco switched on" ok={providerOn}>
          {providerOn ? "Checkout sends shoppers to Yoco." : "Set PAYMENT_PROVIDER to yoco in Vercel, then redeploy."}
        </Row>
        <Row label="Payment confirmations (webhook)" ok={webhook}>
          {webhook
            ? "Yoco tells the store about payments even if a shopper closes the tab."
            : "Recommended. Without it, orders are still confirmed when the shopper returns from Yoco. Press the button below."}
        </Row>
      </ul>

      {hasKey && (
        <div className="flex flex-col gap-4">
          <ConnectWebhookButton connected={webhook} />
          <RecheckButton />
        </div>
      )}

      <p className={`text-sm ${ready ? "text-cyan" : "text-muted"}`}>
        {ready
          ? webhook ? "Ready to take payments." : "Taking payments. Connect the webhook as a backup for shoppers who close the tab."
          : "Payments switch on once the key is added and Yoco is switched on."}
      </p>
    </div>
  );
}
