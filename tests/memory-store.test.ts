import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/store/memory-store";
import { StoreError } from "@/lib/types";

const rules = { freeShippingThresholdCents: 200_000, flatShippingCents: 12_000 };
const NOW = new Date("2026-12-14T08:00:00Z");

async function setup() {
  const store = new MemoryStore(NOW);
  const pack = (await store.getProductBySlug("chaos-rising-booster-pack"))!;
  const box = (await store.getProductBySlug("mega-evolution-flowing-fists-booster-box"))!;
  return { store, pack, box };
}

const contact = { userId: null, email: "Buyer@Example.com", customerName: "Thandi", phone: "0821234567" };

describe("shop orders", () => {
  it("prices from the catalogue and adds shipping below the threshold", async () => {
    const { store, pack } = await setup();
    const order = await store.createShopOrder(
      { ...contact, shippingMethod: "collection", shippingAddress: null, items: [{ productId: pack.id, quantity: 2 }] },
      rules,
    );
    expect(order.subtotalCents).toBe(19_800);
    expect(order.shippingCents).toBe(12_000);
    expect(order.totalCents).toBe(31_800);
    expect(order.email).toBe("buyer@example.com");
    expect(order.status).toBe("pending_payment");
  });

  it("ships free over R2,000", async () => {
    const { store, box } = await setup();
    const order = await store.createShopOrder(
      { ...contact, shippingMethod: "collection", shippingAddress: null, items: [{ productId: box.id, quantity: 1 }] },
      rules,
    );
    expect(order.shippingCents).toBe(0);
  });

  it("refuses more than is in stock and unknown products", async () => {
    const { store, box } = await setup();
    await expect(
      store.createShopOrder({ ...contact, shippingMethod: "collection", shippingAddress: null, items: [{ productId: box.id, quantity: 99 }] }, rules),
    ).rejects.toThrow(StoreError);
    await expect(
      store.createShopOrder(
        { ...contact, shippingMethod: "collection", shippingAddress: null, items: [{ productId: "00000000-0000-4000-8000-000000000000", quantity: 1 }] },
        rules,
      ),
    ).rejects.toThrow("no longer available");
  });

  it("takes stock only when paid, and only once", async () => {
    const { store, box } = await setup();
    const before = box.stock;
    const order = await store.createShopOrder(
      { ...contact, shippingMethod: "collection", shippingAddress: null, items: [{ productId: box.id, quantity: 2 }] },
      rules,
    );
    expect((await store.getProductById(box.id))!.stock).toBe(before);
    await store.markOrderPaid(order.id, "mock", "ref");
    await store.markOrderPaid(order.id, "mock", "ref-again");
    expect((await store.getProductById(box.id))!.stock).toBe(before - 2);
    expect((await store.getOrder(order.id))!.paymentReference).toBe("ref");
  });

  it("flags a paid order when stock ran out after checkout", async () => {
    const { store, box } = await setup();
    const a = await store.createShopOrder({ ...contact, shippingMethod: "collection", shippingAddress: null, items: [{ productId: box.id, quantity: box.stock }] }, rules);
    const b = await store.createShopOrder({ ...contact, shippingMethod: "collection", shippingAddress: null, items: [{ productId: box.id, quantity: 1 }] }, rules);
    await store.markOrderPaid(a.id, "mock", "a");
    const paidB = await store.markOrderPaid(b.id, "mock", "b");
    expect(paidB.status).toBe("paid");
    expect(paidB.fulfilmentNote).toMatch(/^STOCK SHORT/);
    expect((await store.getProductById(box.id))!.stock).toBe(0);
  });
});

describe("auctions", () => {
  async function liveLot() {
    const store = new MemoryStore(new Date(Date.now() - 60_000));
    const lot = (await store.listLots({ includeDrafts: false })).find((l) => l.lotNumber === 103)!;
    store.registerUser("u1", "one@example.com", "Sipho");
    store.registerUser("u2", "two@example.com", "Ayesha");
    return { store, lot };
  }

  it("enforces the minimum and blocks bidding against yourself", async () => {
    const { store, lot } = await liveLot();
    await expect(store.placeBid("u1", lot.id, lot.startingBidCents - 100)).rejects.toThrow("Bid must be at least R1,000");
    const after = await store.placeBid("u1", lot.id, lot.startingBidCents);
    expect(after.currentBidCents).toBe(100_000);
    await expect(store.placeBid("u1", lot.id, 500_000)).rejects.toThrow("already the highest bidder");
    await expect(store.placeBid("u2", lot.id, 105_000)).rejects.toThrow("Bid must be at least R1,100");
    const outbid = await store.placeBid("u2", lot.id, 110_000);
    expect(outbid.currentBidderId).toBe("u2");
    expect(outbid.bidCount).toBe(2);
    const history = await store.getBidHistory(lot.id);
    expect(history[0]).toMatchObject({ bidder: "A***a", amountCents: 110_000 });
  });

  it("extends a lot when bid on in the last 2 minutes", async () => {
    const { store, lot } = await liveLot();
    const soon = new Date(Date.now() + 30_000).toISOString();
    store._setLotTimes(lot.id, new Date(Date.now() - 60_000).toISOString(), soon);
    const after = await store.placeBid("u1", lot.id, lot.startingBidCents);
    expect(Date.parse(after.endsAt) - Date.now()).toBeGreaterThan(110_000);
  });

  it("settles a closed lot into an order for the winner", async () => {
    const { store, lot } = await liveLot();
    await store.placeBid("u1", lot.id, 100_000);
    await store.placeBid("u2", lot.id, 250_000);
    await expect(store.settleLot(lot.id, rules)).rejects.toThrow("has not closed yet");
    store._setLotTimes(lot.id, new Date(Date.now() - 120_000).toISOString(), new Date(Date.now() - 1000).toISOString());
    await expect(store.placeBid("u1", lot.id, 300_000)).rejects.toThrow("closed");
    const settled = await store.settleLot(lot.id, rules);
    expect(settled.status).toBe("settled");
    const order = (await store.getOrder(settled.winnerOrderId!))!;
    expect(order).toMatchObject({ userId: "u2", email: "two@example.com", source: "auction", subtotalCents: 250_000, shippingCents: 0, shippingMethod: null });
    // Settling again does nothing.
    expect((await store.settleLot(lot.id, rules)).winnerOrderId).toBe(settled.winnerOrderId);
  });

  it("settles a lot with no bids without creating an order", async () => {
    const { store, lot } = await liveLot();
    store._setLotTimes(lot.id, new Date(Date.now() - 120_000).toISOString(), new Date(Date.now() - 1000).toISOString());
    const settled = await store.settleLot(lot.id, rules);
    expect(settled).toMatchObject({ status: "settled", winnerOrderId: null });
    expect(await store.listOrders()).toHaveLength(0);
  });

  it("adds delivery to an auction order and recalculates shipping", async () => {
    const { store, lot } = await liveLot();
    await store.placeBid("u1", lot.id, 100_000);
    store._setLotTimes(lot.id, new Date(Date.now() - 120_000).toISOString(), new Date(Date.now() - 1000).toISOString());
    const { winnerOrderId } = await store.settleLot(lot.id, rules);
    const order = await store.setOrderShipping(
      winnerOrderId!,
      { method: "courier", address: { line1: "1 Main Rd", city: "Somerset West", province: "Western Cape", postalCode: "7130" }, phone: "0821234567", customerName: "Sipho" },
      rules,
    );
    expect(order).toMatchObject({ shippingMethod: "courier", shippingCents: 12_000, totalCents: 112_000 });
  });
});
