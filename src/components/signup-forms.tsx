"use client";

import { useActionState } from "react";
import { newsletterAction, stockAlertAction } from "@/app/signup-actions";

const trap = <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />;

export function StockAlertForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(stockAlertAction.bind(null, productId), null);
  if (state?.ok) return <p className="rounded-xl border border-cyan-deep p-4 text-cyan">Done. We&apos;ll email you as soon as it&apos;s back.</p>;
  return (
    <form action={action} className="flex flex-col gap-2 rounded-xl border border-line p-4">
      <label htmlFor="alert-email" className="font-semibold">Sold out. Want an email when it&apos;s back?</label>
      <div className="flex gap-2">
        <input id="alert-email" name="email" type="email" required placeholder="you@example.com" className="field flex-1" autoComplete="email" />
        {trap}
        <button type="submit" disabled={pending} className="btn-gold shrink-0">{pending ? "…" : "Notify me"}</button>
      </div>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}

export function NewsletterForm() {
  const [state, action, pending] = useActionState(newsletterAction, null);
  if (state?.ok) return <p className="text-cyan">You&apos;re on the list. Look out for the Monday roundup.</p>;
  return (
    <form action={action} className="flex flex-col gap-2">
      <label htmlFor="news-email" className="font-semibold text-text">Weekly Pokémon news by email</label>
      <span>New releases, top cards and restocks. Every Monday, unsubscribe any time.</span>
      <div className="flex gap-2">
        <input id="news-email" name="email" type="email" required placeholder="you@example.com" className="field flex-1" autoComplete="email" />
        {trap}
        <button type="submit" disabled={pending} className="btn-gold shrink-0">{pending ? "…" : "Subscribe"}</button>
      </div>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}
