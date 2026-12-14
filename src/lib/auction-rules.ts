// Mirrors public.bid_increment_cents and public.place_bid in supabase/migrations/0001_init.sql.
// Keep both in step: the database is the source of truth when Supabase is connected.
import { formatZar } from "./money";

export const ANTI_SNIPE_MS = 2 * 60 * 1000;

export function bidIncrementCents(currentCents: number): number {
  if (currentCents < 100_000) return 5_000;
  if (currentCents < 1_000_000) return 10_000;
  if (currentCents < 10_000_000) return 100_000;
  return 250_000;
}

export function minNextBidCents(lot: { startingBidCents: number; currentBidCents: number | null }): number {
  return lot.currentBidCents === null
    ? lot.startingBidCents
    : lot.currentBidCents + bidIncrementCents(lot.currentBidCents);
}

export type LotPhase = "draft" | "upcoming" | "live" | "ended" | "settled" | "cancelled";

export function lotPhase(
  lot: { status: string; startsAt: string; endsAt: string },
  now: number = Date.now(),
): LotPhase {
  if (lot.status === "draft") return "draft";
  if (lot.status === "settled") return "settled";
  if (lot.status === "cancelled") return "cancelled";
  if (now < Date.parse(lot.startsAt)) return "upcoming";
  if (now >= Date.parse(lot.endsAt)) return "ended";
  return "live";
}

export type BidCheck = { ok: true } | { ok: false; message: string };

export function checkBid(
  lot: {
    status: string;
    startsAt: string;
    endsAt: string;
    startingBidCents: number;
    currentBidCents: number | null;
    currentBidderId: string | null;
  },
  userId: string | null,
  amountCents: number,
  now: number = Date.now(),
): BidCheck {
  if (!userId) return { ok: false, message: "Please sign in to bid" };
  const phase = lotPhase(lot, now);
  if (phase === "upcoming") return { ok: false, message: "Bidding has not opened yet" };
  if (phase === "ended" || phase === "settled") return { ok: false, message: "Bidding has closed on this lot" };
  if (phase !== "live") return { ok: false, message: "This lot is not open for bidding" };
  if (lot.currentBidderId === userId) return { ok: false, message: "You are already the highest bidder" };
  const min = minNextBidCents(lot);
  if (!Number.isInteger(amountCents) || amountCents < min) {
    return { ok: false, message: `Bid must be at least ${formatZar(min)}` };
  }
  return { ok: true };
}

/** New closing time after a bid at `now`: late bids push the close to 2 minutes out. */
export function closingTimeAfterBid(endsAt: string, now: number = Date.now()): string {
  const end = Date.parse(endsAt);
  return end - now < ANTI_SNIPE_MS ? new Date(now + ANTI_SNIPE_MS).toISOString() : endsAt;
}

/** Next Friday 19:30 South African time (UTC+2, no daylight saving) as an ISO string. */
export function nextFridayCloseIso(from: Date = new Date()): string {
  const sast = new Date(from.getTime() + 2 * 3600_000);
  const daysUntilFriday = (5 - sast.getUTCDay() + 7) % 7;
  const close = Date.UTC(sast.getUTCFullYear(), sast.getUTCMonth(), sast.getUTCDate() + daysUntilFriday, 17, 30);
  return new Date(close <= from.getTime() ? close + 7 * 86_400_000 : close).toISOString();
}
