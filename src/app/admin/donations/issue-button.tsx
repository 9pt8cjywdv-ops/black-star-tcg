"use client";

import { useActionState } from "react";
import { issueCertificateAction } from "./actions";

export function IssueButton({ orderId, issued, disabled }: { orderId: string; issued: boolean; disabled: boolean }) {
  const [state, action, pending] = useActionState(issueCertificateAction.bind(null, orderId), null);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <button type="submit" disabled={disabled || pending} className="btn-gold py-1.5 text-sm">
        {pending ? "Sending…" : issued ? "Email again" : "Issue and email certificate"}
      </button>
      {state?.ok && <span className="text-xs text-cyan">{state.ok}</span>}
      {state?.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}
