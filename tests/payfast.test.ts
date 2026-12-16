import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const PASS = "jt7NOE43FZPn";

async function load() {
  vi.resetModules();
  process.env.PAYMENT_PROVIDER = "payfast";
  process.env.PAYFAST_MERCHANT_ID = "10000100";
  process.env.PAYFAST_MERCHANT_KEY = "46f0cd694581a";
  process.env.PAYFAST_PASSPHRASE = PASS;
  process.env.PAYFAST_SANDBOX = "true";
  process.env.NEXT_PUBLIC_SITE_URL = "https://shop.example";
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  (globalThis as { __bstStore?: unknown }).__bstStore = undefined;
  const pf = await import("@/lib/payments/payfast");
  const { getStore } = await import("@/lib/store");
  return { pf, store: getStore() };
}

async function newOrder(store: Awaited<ReturnType<typeof load>>["store"]) {
  const [p] = await store.listProducts({ view: "sealed" });
  return store.createShopOrder(
    {
      userId: null,
      email: "sipho@example.com",
      customerName: "Sipho Ndlovu",
      phone: "0821234567",
      shippingMethod: "collection",
      shippingAddress: null,
      items: [{ productId: p.id, quantity: 1 }],
    },
    { freeShippingThresholdCents: 200000, flatShippingCents: 12000 },
  );
}

const md5 = (s: string) => createHash("md5").update(s).digest("hex");

describe("PayFast signing matches PHP", () => {
  it("phpUrlencode equals PHP urlencode()", async () => {
    const { pf } = await load();
    // Reference values produced by PHP 8 urlencode().
    expect(pf.phpUrlencode("Black Star TCG order BST-1001")).toBe("Black+Star+TCG+order+BST-1001");
    expect(pf.phpUrlencode("https://blackstartcg.co.za/checkout/pay/x?cancelled=1")).toBe(
      "https%3A%2F%2Fblackstartcg.co.za%2Fcheckout%2Fpay%2Fx%3Fcancelled%3D1",
    );
    expect(pf.phpUrlencode("O'Brien (Jr.) ~*!")).toBe("O%27Brien+%28Jr.%29+%7E%2A%21");
    expect(pf.phpUrlencode("Zoë & Co + 50%")).toBe("Zo%C3%AB+%26+Co+%2B+50%25");
  });

  it("signature equals PayFast's PHP sample generateSignature()", async () => {
    const { pf } = await load();
    const data: [string, string][] = [
      ["merchant_id", "10000100"],
      ["merchant_key", "46f0cd694581a"],
      ["return_url", "https://shop.example/checkout/success/abc"],
      ["cancel_url", "https://shop.example/checkout/pay/abc?cancelled=1"],
      ["notify_url", "https://shop.example/api/payments/payfast"],
      ["name_first", "Sipho"],
      ["name_last", ""],
      ["email_address", "sipho@example.com"],
      ["m_payment_id", "abc"],
      ["amount", "318.00"],
      ["item_name", "Black Star TCG order BST-1001"],
    ];
    expect(pf.payfastSignature(data, PASS)).toBe("a534930327b4e5b1b46594c16a2b3d5c");
  });

  it("builds the form from the order's server-side total", async () => {
    const { pf, store } = await load();
    const order = await newOrder(store);
    const { action, fields } = pf.payfastFormFields(order);
    expect(action).toBe("https://sandbox.payfast.co.za/eng/process");
    const f = Object.fromEntries(fields);
    expect(f).toMatchObject({
      merchant_id: "10000100",
      m_payment_id: order.id,
      amount: (order.totalCents / 100).toFixed(2),
      name_first: "Sipho",
      name_last: "Ndlovu",
      notify_url: "https://shop.example/api/payments/payfast",
    });
    expect(fields.at(-1)?.[0]).toBe("signature");
    expect(f.signature).toBe(pf.payfastSignature(fields.slice(0, -1), PASS));
  });
});

describe("PayFast ITN", () => {
  async function setup() {
    const { pf, store } = await load();
    const order = await newOrder(store);
    await pf.startPayfastCheckout(order);
    const itn = (over: Record<string, string> = {}): [string, string][] => {
      const body: [string, string][] = Object.entries({
        m_payment_id: order.id,
        pf_payment_id: "1089250",
        payment_status: "COMPLETE",
        item_name: `Black Star TCG order ${order.orderNumber}`,
        item_description: "",
        amount_gross: (order.totalCents / 100).toFixed(2),
        amount_fee: "-4.60",
        amount_net: "0.00",
        name_first: "Sipho",
        email_address: "sipho@example.com",
        merchant_id: "10000100",
        ...over,
      });
      const s = body.map(([k, v]) => `${k}=${pf.phpUrlencode(v)}`).join("&") + `&passphrase=${PASS}`;
      return [...body, ["signature", md5(s)]];
    };
    const ok = { sourceIp: "1.2.3.4", checkIp: async () => true, confirm: async () => true };
    return { pf, store, order, itn, ok };
  }

  it("marks the order paid when all four checks pass, once", async () => {
    const { pf, store, order, itn, ok } = await setup();
    expect(await pf.handlePayfastItn(itn(), ok)).toMatch(/^paid/);
    const paid = (await store.getOrder(order.id))!;
    expect(paid).toMatchObject({ status: "paid", paymentProvider: "payfast", paymentReference: "1089250" });
    expect(await pf.handlePayfastItn(itn(), ok)).toMatch(/already paid/);
  });

  it("rejects a tampered notification", async () => {
    const { pf, store, order, itn, ok } = await setup();
    const pairs = itn();
    const tampered = pairs.map(([k, v]) => [k, k === "amount_gross" ? "1.00" : v]) as [string, string][];
    expect(await pf.handlePayfastItn(tampered, ok)).toBe("rejected: bad signature");
    expect((await store.getOrder(order.id))!.status).toBe("pending_payment");
  });

  it("rejects senders that aren't PayFast, and unconfirmed notifications", async () => {
    const { pf, itn, ok } = await setup();
    expect(await pf.handlePayfastItn(itn(), { ...ok, checkIp: async () => false })).toMatch(/not from PayFast/);
    expect(await pf.handlePayfastItn(itn(), { ...ok, confirm: async () => false })).toMatch(/did not confirm/);
    expect(await pf.handlePayfastItn(itn({ merchant_id: "99999999" }), ok)).toMatch(/wrong merchant/);
  });

  it("won't mark paid on a short payment or a non-complete status", async () => {
    const { pf, store, order, itn, ok } = await setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await pf.handlePayfastItn(itn({ amount_gross: "1.00" }), ok)).toMatch(/mismatch/);
    expect(await pf.handlePayfastItn(itn({ payment_status: "CANCELLED" }), ok)).toMatch(/ignored/);
    expect((await store.getOrder(order.id))!.status).toBe("pending_payment");
  });

  it("checks the sender IP against PayFast's hosts", async () => {
    const { pf } = await load();
    const resolve = (async (host: string) =>
      host === "www.payfast.co.za" ? [{ address: "197.97.145.144", family: 4 }] : []) as never;
    expect(await pf.isPayfastIp("197.97.145.144", resolve)).toBe(true);
    expect(await pf.isPayfastIp("::ffff:197.97.145.144", resolve)).toBe(true);
    expect(await pf.isPayfastIp("8.8.8.8", resolve)).toBe(false);
    expect(await pf.isPayfastIp(null, resolve)).toBe(false);
  });
});
