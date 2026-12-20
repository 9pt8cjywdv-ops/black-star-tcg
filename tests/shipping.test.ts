import { describe, expect, it } from "vitest";
import { packParcels, postnetCents } from "../src/lib/shipping";

describe("shipping", () => {
  it("packs a few singles into an XS box", () => {
    expect(packParcels([{ type: "single", quantity: 3 }])).toEqual([{ size: "XS", kg: 0.45 }]);
  });
  it("needs at least a medium box for an ETB", () => {
    expect(packParcels([{ type: "etb-tin", quantity: 1 }])[0].size).toBe("M");
  });
  it("moves up a size for bigger orders", () => {
    const p = packParcels([{ type: "upc", quantity: 3 }]);
    expect(p).toHaveLength(1);
    expect(p[0].size).toBe("L");
  });
  it("splits orders too big for one box", () => {
    expect(packParcels([{ type: "upc", quantity: 8 }]).length).toBeGreaterThan(1);
  });
  it("prices PostNet by weight", () => {
    expect(postnetCents([{ type: "single", quantity: 2 }])).toBe(9_900);
    expect(postnetCents([{ type: "etb-tin", quantity: 1 }])).toBe(10_900);
    expect(postnetCents([{ type: "upc", quantity: 2 }])).toBe(10_900 + 3 * 2_500);
  });
});
