import { describe, expect, it } from "vitest";
import {
  bidIncrementCents,
  checkBid,
  closingTimeAfterBid,
  lotPhase,
  minNextBidCents,
  nextFridayCloseIso,
} from "@/lib/auction-rules";
import { matchesFilter, type Product } from "@/lib/catalog";
import { formatZar, parseZarToCents } from "@/lib/money";
import { shippingCentsFor } from "@/lib/pricing";
import { isoToSastInput, sastInputToIso } from "@/lib/sast";

describe("money", () => {
  it("formats rand", () => {
    expect(formatZar(399_900)).toBe("R3,999");
    expect(formatZar(48_019_100)).toBe("R480,191");
    expect(formatZar(9_950)).toBe("R99.50");
    expect(formatZar(0)).toBe("R0");
  });
  it("parses rand", () => {
    expect(parseZarToCents("3999")).toBe(399_900);
    expect(parseZarToCents("R3,999.5")).toBe(399_950);
    expect(parseZarToCents("3 999")).toBe(399_900);
    expect(parseZarToCents("abc")).toBeNull();
    expect(parseZarToCents("1.234")).toBeNull();
    expect(parseZarToCents("-5")).toBeNull();
  });
});

describe("shipping", () => {
  const rules = { freeShippingThresholdCents: 200_000, flatShippingCents: 12_000 };
  it("is free at and above the threshold", () => {
    expect(shippingCentsFor(200_000, rules)).toBe(0);
    expect(shippingCentsFor(199_999, rules)).toBe(12_000);
  });
});

describe("bid rules", () => {
  const base = {
    status: "published",
    startsAt: "2026-12-14T00:00:00Z",
    endsAt: "2026-12-18T17:30:00Z",
    startingBidCents: 100_000,
    currentBidCents: null as number | null,
    currentBidderId: null as string | null,
  };
  const now = Date.parse("2026-12-15T10:00:00Z");

  it("uses tiered increments", () => {
    expect(bidIncrementCents(99_999)).toBe(5_000);
    expect(bidIncrementCents(100_000)).toBe(10_000);
    expect(bidIncrementCents(1_000_000)).toBe(100_000);
    expect(bidIncrementCents(10_000_000)).toBe(250_000);
  });
  it("requires the starting bid first, then current + increment", () => {
    expect(minNextBidCents(base)).toBe(100_000);
    expect(minNextBidCents({ ...base, currentBidCents: 420_000 })).toBe(430_000);
  });
  it("accepts a valid bid and rejects bad ones", () => {
    expect(checkBid(base, "u1", 100_000, now)).toEqual({ ok: true });
    expect(checkBid(base, null, 100_000, now)).toMatchObject({ ok: false, message: "Please sign in to bid" });
    expect(checkBid(base, "u1", 99_999, now)).toMatchObject({ ok: false, message: "Bid must be at least R1,000" });
    const leading = { ...base, currentBidCents: 100_000, currentBidderId: "u1" };
    expect(checkBid(leading, "u1", 200_000, now)).toMatchObject({ ok: false, message: "You are already the highest bidder" });
    expect(checkBid(base, "u1", 100_000, Date.parse("2026-12-19T00:00:00Z"))).toMatchObject({ ok: false });
    expect(checkBid({ ...base, status: "draft" }, "u1", 100_000, now)).toMatchObject({ ok: false });
  });
  it("extends a late bid to 2 minutes out, and leaves early bids alone", () => {
    const end = "2026-12-18T17:30:00.000Z";
    const late = Date.parse(end) - 30_000;
    expect(closingTimeAfterBid(end, late)).toBe(new Date(late + 120_000).toISOString());
    expect(closingTimeAfterBid(end, Date.parse(end) - 10 * 60_000)).toBe(end);
  });
  it("works out phases", () => {
    expect(lotPhase(base, Date.parse("2026-12-13T00:00:00Z"))).toBe("upcoming");
    expect(lotPhase(base, now)).toBe("live");
    expect(lotPhase(base, Date.parse("2026-12-18T17:30:00Z"))).toBe("ended");
    expect(lotPhase({ ...base, status: "settled" }, now)).toBe("settled");
  });
  it("finds next Friday 19:30 SAST", () => {
    expect(nextFridayCloseIso(new Date("2026-12-14T07:00:00Z"))).toBe("2026-12-18T17:30:00.000Z");
    // Friday after closing time rolls to the following week.
    expect(nextFridayCloseIso(new Date("2026-12-18T18:00:00Z"))).toBe("2026-12-25T17:30:00.000Z");
    // Friday morning stays the same day.
    expect(nextFridayCloseIso(new Date("2026-12-18T06:00:00Z"))).toBe("2026-12-18T17:30:00.000Z");
  });
});

describe("SAST conversions", () => {
  it("round-trips datetime-local values", () => {
    expect(sastInputToIso("2026-12-18T19:30")).toBe("2026-12-18T17:30:00.000Z");
    expect(isoToSastInput("2026-12-18T17:30:00.000Z")).toBe("2026-12-18T19:30");
    expect(sastInputToIso("nonsense")).toBeNull();
  });
});

describe("shop views", () => {
  const p = (over: Partial<Product>): Product => ({
    id: "x", slug: "x", name: "Flowing Fists Booster Box", description: "", game: "pokemon", type: "booster-box",
    language: "English", setName: "Mega Evolution", imageUrl: null, priceCents: 1, compareAtCents: null, stock: 1,
    isPreorder: false, releaseDate: null, stockNote: null, isFeatured: false, isActive: true, sortOrder: 0, ...over,
  });
  it("keeps pre-orders out of the main shop and in their own view", () => {
    expect(matchesFilter(p({ isPreorder: true }), { view: "all" })).toBe(false);
    expect(matchesFilter(p({ isPreorder: true }), { view: "preorders" })).toBe(true);
    expect(matchesFilter(p({}), { view: "preorders" })).toBe(false);
  });
  it("splits sealed and singles", () => {
    expect(matchesFilter(p({ type: "graded" }), { view: "singles" })).toBe(true);
    expect(matchesFilter(p({ type: "graded" }), { view: "sealed" })).toBe(false);
    expect(matchesFilter(p({}), { view: "sealed" })).toBe(true);
  });
  it("hides inactive products and filters by search words", () => {
    expect(matchesFilter(p({ isActive: false }), {})).toBe(false);
    expect(matchesFilter(p({}), { q: "fists box" })).toBe(true);
    expect(matchesFilter(p({}), { q: "charizard" })).toBe(false);
  });
});
