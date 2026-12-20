import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Countdown } from "@/components/countdown";
import { ProductImage } from "@/components/product-image";
import { formatZar } from "@/lib/money";
import { featuredRaffle, RAND_PER_ENTRY, rafflePhase, type Raffle } from "@/lib/raffles";

export const metadata: Metadata = { title: "Weekly raffle" };

const sast = (iso: string) =>
  new Date(iso).toLocaleString("en-ZA", {
    timeZone: "Africa/Johannesburg",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function RafflePage() {
  return (
    <div className="container-bst pt-8 pb-12">
      <span className="eyebrow text-gold">Weekly raffle</span>
      <h1 className="mt-2 font-display text-4xl font-bold md:text-5xl">Spend R{RAND_PER_ENTRY}, get an entry.</h1>
      <p className="mt-3 max-w-2xl text-soft">
        Every R{RAND_PER_ENTRY} of products in a paid order earns one entry into this week&apos;s raffle. Entries are
        added automatically when your payment goes through, and the more you spend the more entries you get. Nothing
        to buy separately and no extra cost.{" "}
        <Link href="/policies/raffle" className="text-gold underline">Raffle rules</Link>
      </p>
      <Suspense fallback={<p className="mt-8 text-muted">Loading the raffle…</p>}>
        <Current />
      </Suspense>
    </div>
  );
}

async function Current() {
  await connection();
  const { current, past } = await featuredRaffle();
  return (
    <>
      {current ? <RaffleHero raffle={current} /> : (
        <div className="card mt-8 p-6 text-soft">The next raffle prize goes up soon. Check back this week.</div>
      )}
      {past.length > 0 && (
        <>
          <h2 className="mt-12 mb-4 font-display text-2xl font-bold">Past winners</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
            {past.slice(0, 12).map((r) => (
              <div key={r.id} className="card flex gap-4 p-4">
                <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-panel-2">
                  <ProductImage src={r.imageUrl} alt="" sizes="80px" />
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-xs text-muted">Drawn {r.drawnAt ? sast(r.drawnAt) : ""}</span>
                  <span className="leading-snug font-semibold">{r.title}</span>
                  <span className="mt-auto text-sm">
                    Won by <span className="font-semibold text-gold">{r.winnerDisplay}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function RaffleHero({ raffle }: { raffle: Raffle }) {
  const phase = rafflePhase(raffle);
  return (
    <div className="card mt-8 grid gap-6 p-6 md:grid-cols-[minmax(0,360px)_1fr]">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-panel-2">
        <div className="absolute inset-[8%]">
          <ProductImage src={raffle.imageUrl} alt={raffle.title} sizes="(min-width: 768px) 360px, 90vw" priority />
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <span className="eyebrow text-cyan">
          {phase === "open" ? "This week's prize" : phase === "upcoming" ? "Next prize" : phase === "drawn" ? "Winner drawn" : "Entries closed · draw coming up"}
        </span>
        <h2 className="font-display text-3xl font-bold">{raffle.title}</h2>
        {raffle.prizeValueCents > 0 && (
          <p className="text-soft">
            Prize value <span className="font-display text-xl font-bold text-gold">{formatZar(raffle.prizeValueCents)}</span>
          </p>
        )}
        {raffle.description && <p className="whitespace-pre-line text-soft">{raffle.description}</p>}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line p-3">
            <dt className="text-xs text-muted">{phase === "upcoming" ? "Opens in" : "Closes in"}</dt>
            <dd className="font-display text-lg font-bold text-cyan">
              {phase === "open" ? <Countdown endsAt={raffle.endsAt} /> : phase === "upcoming" ? <Countdown endsAt={raffle.startsAt} /> : "Closed"}
            </dd>
          </div>
          <div className="rounded-xl border border-line p-3">
            <dt className="text-xs text-muted">Entries so far</dt>
            <dd className="font-display text-lg font-bold">{raffle.totalTickets}</dd>
          </div>
          <div className="rounded-xl border border-line p-3">
            <dt className="text-xs text-muted">Draw</dt>
            <dd className="text-sm font-semibold">After {sast(raffle.endsAt)}</dd>
          </div>
        </dl>
        {phase === "drawn" ? (
          <p className="text-lg">
            Congratulations <span className="font-semibold text-gold">{raffle.winnerDisplay}</span>!
          </p>
        ) : (
          <div className="flex flex-wrap gap-3">
            <Link href="/shop" className="btn-gold">Shop to enter</Link>
            <Link href="/policies/raffle" className="btn-ghost">How it works</Link>
          </div>
        )}
      </div>
    </div>
  );
}
