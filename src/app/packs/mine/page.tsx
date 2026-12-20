import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { formatZar } from "@/lib/money";
import { listOpenings, OPENING_STATUS } from "@/lib/packs";
import { sellBackAction, shipCardAction } from "../actions";
import { RipPack } from "./rip-button";

export const metadata: Metadata = { title: "Your packs", robots: { index: false } };

export default function MyPacks() {
  return (
    <div className="container-bst pt-8 pb-12">
      <h1 className="font-display text-4xl font-bold">Your packs and cards</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Mine />
      </Suspense>
    </div>
  );
}

async function Mine() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/packs/mine");
  const all = await listOpenings({ userId: user.id });
  const unopened = all.filter((o) => o.status === "unopened");
  const cards = all.filter((o) => o.status !== "unopened");
  return (
    <div className="mt-6 flex flex-col gap-10">
      <section>
        <h2 className="font-display text-2xl font-bold">Unopened ({unopened.length})</h2>
        {unopened.length === 0 ? (
          <p className="mt-2 text-muted">No packs waiting. <Link href="/packs" className="text-gold underline">Buy a pack</Link></p>
        ) : (
          <div className="mt-4 flex flex-wrap gap-6">
            {unopened.map((o) => <RipPack key={o.id} openingId={o.id} tierName={o.tierName} />)}
          </div>
        )}
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold">Your cards ({cards.length})</h2>
        {cards.length === 0 ? (
          <p className="mt-2 text-muted">Cards you pull show up here.</p>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {cards.map((o) => (
              <li key={o.id} className="card flex gap-4 p-4">
                {o.cardImage && (
                  // eslint-disable-next-line @next/next/no-img-element -- product photos
                  <img src={o.cardImage} alt="" className="h-28 w-20 shrink-0 rounded object-contain" />
                )}
                <div className="flex flex-1 flex-col gap-2 text-sm">
                  <span className="font-semibold">{o.cardName}</span>
                  <span className="text-muted">{o.tierName} pack · worth {formatZar(o.valueCents ?? 0)}</span>
                  <span className="text-cyan">{OPENING_STATUS[o.status]}{o.status === "buyback_requested" ? ` · ${formatZar(o.buybackCents ?? 0)} paid by EFT within 2 working days` : ""}</span>
                  {o.status === "opened" && !o.claimOrderId && (
                    <div className="flex flex-wrap gap-2">
                      <form action={shipCardAction.bind(null, o.id)}>
                        <button type="submit" className="btn-gold py-1.5 text-sm">Ship it to me</button>
                      </form>
                      <form action={sellBackAction.bind(null, o.id)}>
                        <button type="submit" className="btn-ghost py-1.5 text-sm">Sell back for {formatZar(o.buybackCents ?? 0)}</button>
                      </form>
                    </div>
                  )}
                  {o.status === "opened" && o.claimOrderId && (
                    <Link href={`/checkout/pay/${o.claimOrderId}`} className="text-gold underline">Choose delivery and pay shipping</Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
