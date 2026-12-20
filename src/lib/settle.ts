import "server-only";
import { lotPhase } from "./auction-rules";
import { getStore } from "./store";

/** Closes every lot whose time is up: creates winners' orders. Safe to run repeatedly. */
export async function settleEndedLots(): Promise<{ settled: number[]; failed: number[] }> {
  const store = getStore();
  const lots = await store.listLots({ includeDrafts: true });
  const settled: number[] = [];
  const failed: number[] = [];
  for (const lot of lots.filter((l) => l.status === "published" && lotPhase(l) === "ended")) {
    try {
      // Shipping is priced when the winner chooses where it goes (saveOrderShipping).
      await store.settleLot(lot.id, { freeShippingThresholdCents: 0, flatShippingCents: 0 });
      settled.push(lot.lotNumber);
      const order = (await store.listOrders()).find((o) => o.auctionId === lot.id);
      if (order) {
        await import("./email").then((m) => m.emailAuctionWon(order, lot.title)).catch((e) => console.error("Auction email failed", e));
      }
    } catch (e) {
      console.error(`Settling lot ${lot.lotNumber} failed`, e);
      failed.push(lot.lotNumber);
    }
  }
  return { settled, failed };
}
