"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { bidIncrementCents } from "@/lib/auction-rules";
import { formatZar, parseZarToCents } from "@/lib/money";
import type { LotView } from "@/lib/lot-view";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { Countdown } from "@/components/countdown";
import { placeBidAction } from "../actions";

const POLL_MS = 4000;

export function LiveLot({ initial, signedIn }: { initial: LotView; signedIn: boolean }) {
  const [view, setView] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const [pending, startTransition] = useTransition();
  const lastEnd = useRef(initial.endsAt);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/auctions/${initial.id}`, { cache: "no-store" });
      if (res.ok) setView(await res.json());
    } catch {
      // Network blip: the next poll catches up.
    }
  }, [initial.id]);

  // Polling keeps every viewer in step; Supabase Realtime makes it instant when connected.
  useEffect(() => {
    const t = window.setInterval(refresh, POLL_MS);
    const supabase = getBrowserSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL, (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY));
    const channel = supabase
      ?.channel(`lot-${initial.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "auctions", filter: `id=eq.${initial.id}` }, refresh)
      .subscribe();
    return () => {
      window.clearInterval(t);
      if (channel) supabase?.removeChannel(channel);
    };
  }, [initial.id, refresh]);

  const wasLeading = useRef(initial.youLead);
  useEffect(() => {
    if (wasLeading.current && !view.youLead && view.phase === "live") {
      setNotice(null);
      setError(`You've been outbid. The bid is now ${formatZar(view.currentBidCents ?? view.startingBidCents)}.`);
    }
    wasLeading.current = view.youLead;
  }, [view.youLead, view.phase, view.currentBidCents, view.startingBidCents]);

  useEffect(() => {
    if (view.endsAt !== lastEnd.current && view.phase === "live") {
      setNotice("Late bid: closing time extended by 2 minutes.");
    }
    lastEnd.current = view.endsAt;
  }, [view.endsAt, view.phase]);

  const bid = (amountCents: number) => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const r = await placeBidAction(view.id, amountCents);
      if (r.view) setView(r.view);
      if (r.ok) {
        setNotice(`Bid of ${formatZar(amountCents)} placed. You're the highest bidder.`);
        setCustom("");
      } else setError(r.error);
    });
  };

  const live = view.phase === "live";
  const quick = [view.minNextBidCents];
  const step = bidIncrementCents(view.minNextBidCents);
  quick.push(view.minNextBidCents + step, view.minNextBidCents + step * 4);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3">
        <div className="card flex flex-col gap-1 p-4">
          <span className="text-sm text-muted">{view.currentBidCents === null ? "Starting bid" : "Current bid"}</span>
          <span className="font-display text-3xl font-bold text-gold" aria-live="polite">
            {formatZar(view.currentBidCents ?? view.startingBidCents)}
          </span>
          <span className="text-sm text-muted">
            {view.bidCount} bid{view.bidCount === 1 ? "" : "s"}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl border border-cyan-deep bg-[#11111a] p-4">
          <span className="text-sm text-muted">
            {view.phase === "upcoming" ? "Opens in" : live ? "Closes in" : "Status"}
          </span>
          {live || view.phase === "upcoming" ? (
            <Countdown endsAt={live ? view.endsAt : view.startsAt} className="font-display text-2xl font-bold text-cyan" />
          ) : (
            <span className="font-display text-2xl font-bold text-muted">Closed</span>
          )}
          <span className="text-sm text-muted">
            {new Date(view.endsAt).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg", weekday: "short", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })} SAST
          </span>
        </div>
      </div>

      {view.youLead && live && (
        <p className="rounded-xl border border-cyan-deep bg-[#11111a] px-4 py-3">You&apos;re the highest bidder. We&apos;ll show it here if you&apos;re outbid.</p>
      )}
      {notice && !error && <p role="status" className="text-sm text-cyan">{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}

      {live && !signedIn && (
        <Link href={`/login?next=/auctions/${view.id}`} className="btn-gold h-12">Sign in to bid</Link>
      )}
      {live && signedIn && !view.youLead && (
        <div className="flex flex-col gap-3">
          <span className="text-sm text-muted">Quick bid</span>
          <div className="grid grid-cols-3 gap-2.5">
            {quick.map((amount) => (
              <button key={amount} type="button" disabled={pending} onClick={() => bid(amount)} className="btn h-13 border border-gold text-gold hover:bg-gold hover:text-ink">
                {formatZar(amount)}
              </button>
            ))}
          </div>
          <form
            className="flex gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              const cents = parseZarToCents(custom);
              if (cents === null) setError("Enter an amount in Rand, e.g. 4500");
              else bid(cents);
            }}
          >
            <label className="sr-only" htmlFor="custom-bid">Your bid in Rand</label>
            <input
              id="custom-bid"
              inputMode="decimal"
              placeholder={`${formatZar(view.minNextBidCents)} or more`}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              className="field h-12 flex-1"
            />
            <button type="submit" disabled={pending || !custom} className="btn-gold h-12">Place bid</button>
          </form>
        </div>
      )}

      <p className="text-sm leading-relaxed text-muted">
        No reserve. Bids in the last 2 minutes extend the lot by 2 minutes. Winners pay within 48 hours; shipping is
        insured and tracked.
      </p>

      <section aria-labelledby="history" className="border-t border-line">
        <h2 id="history" className="eyebrow pt-4 pb-2 text-muted">Bid history</h2>
        {view.history.length === 0 ? (
          <p className="py-2 text-sm text-muted">No bids yet. Be the first.</p>
        ) : (
          <ul>
            {view.history.map((h, i) => (
              <li key={`${h.createdAt}-${i}`} className="flex justify-between border-b border-[#1c1c28] py-2.5 text-[15px]">
                <span>{h.bidder}</span>
                <span className="text-muted">
                  {new Date(h.createdAt).toLocaleTimeString("en-ZA", { timeZone: "Africa/Johannesburg", hour: "2-digit", minute: "2-digit" })}
                </span>
                <span className="font-semibold">{formatZar(h.amountCents)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
