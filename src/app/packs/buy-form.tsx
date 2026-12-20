"use client";

import { useActionState } from "react";
import { buyPackAction } from "./actions";

export function BuyForm({ tierId, price, soldOut }: { tierId: string; price: string; soldOut: boolean }) {
  const [state, action, pending] = useActionState(buyPackAction.bind(null, tierId), null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <label className="label w-24">
          Packs
          <select name="quantity" className="field" defaultValue="1" disabled={soldOut}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="label flex-1">
          Mobile number
          <input name="phone" type="tel" required autoComplete="tel" placeholder="082 123 4567" className="field" disabled={soldOut} />
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm text-soft">
        <input type="checkbox" name="age" required className="mt-1 size-4" disabled={soldOut} />
        I&apos;m 18 or older and I understand each pack gives one random card, which may be worth less than I paid.
      </label>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button type="submit" disabled={soldOut || pending} className="btn-gold">
        {soldOut ? "Sold out" : pending ? "One moment…" : `Buy for ${price} each`}
      </button>
    </form>
  );
}
