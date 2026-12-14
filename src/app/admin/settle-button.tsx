"use client";

import { useState, useTransition } from "react";
import { settleLotsAction } from "./actions";

export function SettleButton() {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={pending}
        className="btn-cyan"
        onClick={() => start(async () => setMessage((await settleLotsAction()).message))}
      >
        {pending ? "Settling…" : "Settle closed lots now"}
      </button>
      {message && <p role="status" className="text-sm text-soft">{message}</p>}
    </div>
  );
}
