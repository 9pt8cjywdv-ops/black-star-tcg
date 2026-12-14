import "server-only";
import { lotPhase } from "./auction-rules";
import { config } from "./config";
import { getStore } from "./store";

/** Closes every lot whose time is up: creates winners' orders. Safe to run repeatedly. */
export async function settleEndedLots(): Promise<{ settled: number[]; failed: number[] }> {
  const store = getStore();
  const lots = await store.listLots({ includeDrafts: true });
  const settled: number[] = [];
  const failed: number[] = [];
  for (const lot of lots.filter((l) => l.status === "published" && lotPhase(l) === "ended")) {
    try {
      await store.settleLot(lot.id, {
        freeShippingThresholdCents: config.freeShippingThresholdCents,
        flatShippingCents: config.flatShippingCents,
      });
      settled.push(lot.lotNumber);
    } catch (e) {
      console.error(`Settling lot ${lot.lotNumber} failed`, e);
      failed.push(lot.lotNumber);
    }
  }
  return { settled, failed };
}
