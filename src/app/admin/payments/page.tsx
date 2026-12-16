import { connection } from "next/server";
import { Suspense } from "react";
import { config, isSupabaseConfigured } from "@/lib/config";
import { payfastConfigured, payfastHost } from "@/lib/payments/payfast";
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
  return config.paymentProvider === "yoco" ? <YocoStatus /> : <PayfastStatus />;
}

function PayfastStatus() {
  const on = config.paymentProvider === "payfast";
  const details = payfastConfigured();
  const pass = Boolean(config.payfastPassphrase);
  const sandbox = config.payfastSandbox;
  const ready = on && details;
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Payments</h1>
        <p className="mt-2 text-soft">
          PayFast takes card, Apple Pay, Google Pay, instant EFT, Capitec Pay and more. An order is marked paid only after PayFast&apos;s
          server confirms the payment and the amount matches.
        </p>
      </div>
      <ul className="card flex flex-col gap-4 p-6">
        <Row label="Merchant ID and key" ok={details}>
          {details ? `Merchant ${config.payfastMerchantId}.` : "Add PAYFAST_MERCHANT_ID and PAYFAST_MERCHANT_KEY in Vercel, then redeploy."}
        </Row>
        <Row label="Passphrase" ok={pass}>
          {pass ? "Set. Payments are signed with it." : "Set a Salt Passphrase in PayFast (Settings → Developer Settings) and add it as PAYFAST_PASSPHRASE."}
        </Row>
        <Row label="PayFast switched on" ok={on}>
          {on ? `Checkout sends shoppers to ${payfastHost()}.` : "Set PAYMENT_PROVIDER to payfast in Vercel, then redeploy."}
        </Row>
        <Row label="Mode" ok={!sandbox}>
          {sandbox ? "Sandbox: test payments only, no real money." : "Live: real payments."}
        </Row>
      </ul>
      <p className={`text-sm ${ready ? "text-cyan" : "text-muted"}`}>
        {ready ? (sandbox ? "Ready for test payments." : "Ready to take payments.") : "Payments switch on once the details are added and PayFast is switched on."}
      </p>
    </div>
  );
}

async function YocoStatus() {
  const hasKey = Boolean(config.yocoSecretKey);
  const webhook =
    Boolean(config.yocoWebhookSecret) || (isSupabaseConfigured && Boolean(await getStore().getSetting(YOCO_WEBHOOK_SECRET_SETTING)));
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">Payments (Yoco)</h1>
      <ul className="card flex flex-col gap-4 p-6">
        <Row label="Yoco secret key" ok={hasKey}>
          {hasKey ? (isLiveKey() ? "Live key." : "Test key.") : "Add YOCO_SECRET_KEY in Vercel, then redeploy."}
        </Row>
        <Row label="Payment confirmations (webhook)" ok={webhook}>
          {webhook ? "Connected." : "Recommended. Press the button below."}
        </Row>
      </ul>
      {hasKey && (
        <div className="flex flex-col gap-4">
          <ConnectWebhookButton connected={webhook} />
          <RecheckButton />
        </div>
      )}
    </div>
  );
}
