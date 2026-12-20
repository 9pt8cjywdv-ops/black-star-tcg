import type { Metadata } from "next";
import { SellForm } from "./sell-form";

export const metadata: Metadata = {
  title: "Sell your cards",
  description: "Sell your Pokémon, One Piece and Dragon Ball cards to Black Star TCG for cash or store credit.",
};

export default function SellPage() {
  return (
    <div className="container-bst max-w-3xl pt-8 pb-12">
      <h1 className="font-display text-4xl font-bold">Sell your cards</h1>
      <p className="mt-3 text-soft">
        We buy singles, graded slabs and sealed product. Tell us what you have and we&apos;ll come back with an offer within 2 working days.
        Store credit gets you more than cash.
      </p>
      <ol className="my-6 grid gap-3 text-sm text-soft md:grid-cols-3">
        {[
          ["1. Tell us", "List your cards and add a few photos."],
          ["2. Get an offer", "We reply by email with a price for each item."],
          ["3. Get paid", "Send them to us by Pudo. We pay by EFT or store credit once they arrive and check out."],
        ].map(([t, d]) => (
          <li key={t} className="card p-4">
            <span className="block font-semibold text-gold">{t}</span>
            {d}
          </li>
        ))}
      </ol>
      <SellForm />
      <p className="mt-4 text-xs text-muted">We use your details only to reply to this request. Offers depend on the cards arriving in the condition described.</p>
    </div>
  );
}
