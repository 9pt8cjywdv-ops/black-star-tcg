import "server-only";
import { lotPhase, minNextBidCents, type LotPhase } from "./auction-rules";
import { getStore } from "./store";
import type { BidHistoryEntry, Lot } from "./types";

/** What the browser is allowed to see about a lot. Bidder ids stay on the server. */
export type LotView = {
  id: string;
  lotNumber: number;
  title: string;
  description: string;
  imageUrl: string | null;
  startingBidCents: number;
  currentBidCents: number | null;
  bidCount: number;
  startsAt: string;
  endsAt: string;
  phase: LotPhase;
  minNextBidCents: number;
  youLead: boolean;
  history: BidHistoryEntry[];
};

export async function buildLotView(lot: Lot, userId: string | null): Promise<LotView> {
  return {
    id: lot.id,
    lotNumber: lot.lotNumber,
    title: lot.title,
    description: lot.description,
    imageUrl: lot.imageUrl,
    startingBidCents: lot.startingBidCents,
    currentBidCents: lot.currentBidCents,
    bidCount: lot.bidCount,
    startsAt: lot.startsAt,
    endsAt: lot.endsAt,
    phase: lotPhase(lot),
    minNextBidCents: minNextBidCents(lot),
    youLead: Boolean(userId && lot.currentBidderId === userId),
    history: await getStore().getBidHistory(lot.id, 8),
  };
}
