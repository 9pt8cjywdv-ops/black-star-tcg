"use client";

import { useState, useTransition } from "react";
import { connectYocoWebhookAction, recheckYocoOrdersAction } from "../actions";

type Result = { message: string; ok: boolean } | null;

function ActionButton({ label, busy, run, className }: { label: string; busy: string; run: () => Promise<Result>; className: string }) {
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={pending} className={className} onClick={() => start(async () => setResult(await run()))}>
        {pending ? busy : label}
      </button>
      {result && (
        <p role="status" className={`text-sm ${result.ok ? "text-cyan" : "text-danger"}`}>{result.message}</p>
      )}
    </div>
  );
}

export function ConnectWebhookButton({ connected }: { connected: boolean }) {
  return (
    <ActionButton
      label={connected ? "Reconnect Yoco webhook" : "Connect Yoco webhook"}
      busy="Connecting…"
      run={connectYocoWebhookAction}
      className={connected ? "btn-ghost" : "btn-gold"}
    />
  );
}

export function RecheckButton() {
  return <ActionButton label="Check unpaid orders with Yoco" busy="Checking…" run={recheckYocoOrdersAction} className="btn-ghost" />;
}
