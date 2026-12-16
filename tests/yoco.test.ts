import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const SECRET_BYTES = Buffer.from("super-secret-signing-key-bytes!!");
const SECRET = `whsec_${SECRET_BYTES.toString("base64")}`;

function sign(id: string, ts: string, body: string, key: Buffer = SECRET_BYTES) {
  return "v1," + createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest("base64");
}

async function load() {
  vi.resetModules();
  process.env.PAYMENT_PROVIDER = "yoco";
  process.env.YOCO_SECRET_KEY = "sk_test_abc";
  process.env.NEXT_PUBLIC_SITE_URL = "https://shop.example";
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  (globalThis as { __bstStore?: unknown }).__bstStore = undefined;
  const yoco = await import("@/lib/payments/yoco");
  const { getStore } = await import("@/lib/store");
  return { yoco, store: getStore() };
}

async function newOrder(store: Awaited<ReturnType<typeof load>>["store"]) {
  const [p] = await store.listProducts({ view: "sealed" });
  return store.createShopOrder(
    {
      userId: null,
      email: "buyer@example.com",
      customerName: "Buyer",
      phone: "0821234567",
      shippingMethod: "collection",
      shippingAddress: null,
      items: [{ productId: p.id, quantity: 1 }],
    },
    { freeShippingThresholdCents: 200000, flatShippingCents: 12000 },
  );
}

describe("Yoco webhook signatures", () => {
  it("accepts a valid Standard Webhooks signature and rejects tampering", async () => {
    const { yoco } = await load();
    const now = 1_800_000_000;
    const ts = String(now);
    const body = '{"type":"payment.succeeded"}';
    const headers = { id: "msg_1", timestamp: ts, signature: sign("msg_1", ts, body) };
    expect(yoco.verifyYocoSignature(SECRET, headers, body, now)).toBe(true);
    expect(yoco.verifyYocoSignature(SECRET, headers, body + " ", now)).toBe(false);
    expect(yoco.verifyYocoSignature("whsec_" + Buffer.from("other").toString("base64"), headers, body, now)).toBe(false);
    // several signatures, one valid
    expect(yoco.verifyYocoSignature(SECRET, { ...headers, signature: `v1,AAAA ${headers.signature}` }, body, now)).toBe(true);
  });

  it("rejects stale timestamps and missing headers", async () => {
    const { yoco } = await load();
    const now = 1_800_000_000;
    const ts = String(now - 600);
    const body = "{}";
    expect(yoco.verifyYocoSignature(SECRET, { id: "m", timestamp: ts, signature: sign("m", ts, body) }, body, now)).toBe(false);
    expect(yoco.verifyYocoSignature(SECRET, { id: null, timestamp: ts, signature: "v1,x" }, body, now)).toBe(false);
    expect(yoco.verifyYocoSignature("", { id: "m", timestamp: String(now), signature: "v1,x" }, body, now)).toBe(false);
  });
});

describe("Yoco checkout and confirmation", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  const reply = (body: unknown, status = 200) =>
    Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

  it("creates a checkout for the server-side total and stores its id", async () => {
    const { yoco, store } = await load();
    const order = await newOrder(store);
    fetchMock.mockReturnValueOnce(reply({ id: "ch_123", redirectUrl: "https://c.yoco.com/checkout/ch_123" }));

    const res = await yoco.startYocoCheckout(order);
    expect(res.redirectUrl).toBe("https://c.yoco.com/checkout/ch_123");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://payments.yoco.com/api/checkouts");
    expect(init.headers.Authorization).toBe("Bearer sk_test_abc");
    expect(init.headers["Idempotency-Key"]).toBe(`bst-${order.id}-${order.totalCents}`);
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ amount: order.totalCents, currency: "ZAR", metadata: { orderId: order.id } });
    expect(body.successUrl).toBe(`https://shop.example/checkout/success/${order.id}`);

    const saved = await store.getOrder(order.id);
    expect(saved).toMatchObject({ paymentProvider: "yoco", paymentReference: "ch_123", status: "pending_payment" });
  });

  it("marks paid only when Yoco says completed with the right amount", async () => {
    const { yoco, store } = await load();
    const order = await newOrder(store);
    await store.setPaymentCheckout(order.id, "yoco", "ch_9");
    const pending = (await store.getOrder(order.id))!;

    fetchMock.mockReturnValueOnce(reply({ id: "ch_9", status: "started", amount: order.totalCents, currency: "ZAR" }));
    expect((await yoco.confirmYocoOrder(pending)).status).toBe("pending_payment");

    fetchMock.mockReturnValueOnce(reply({ id: "ch_9", status: "completed", amount: order.totalCents - 100, currency: "ZAR" }));
    expect((await yoco.confirmYocoOrder(pending)).status).toBe("pending_payment");

    fetchMock.mockReturnValueOnce(reply({ id: "ch_9", status: "completed", amount: order.totalCents, currency: "ZAR" }));
    const paid = await yoco.confirmYocoOrder(pending);
    expect(paid.status).toBe("paid");
    expect(paid.paymentReference).toBe("ch_9");
  });

  it("a failed Yoco lookup leaves the order unpaid", async () => {
    const { yoco, store } = await load();
    const order = await newOrder(store);
    await store.setPaymentCheckout(order.id, "yoco", "ch_x");
    fetchMock.mockReturnValueOnce(reply({ message: "nope" }, 500));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await yoco.confirmYocoOrder((await store.getOrder(order.id))!)).status).toBe("pending_payment");
  });
});

describe("Yoco webhook events", () => {
  it("pays the matching order once, and ignores mismatches and other events", async () => {
    const { yoco, store } = await load();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const order = await newOrder(store);
    await store.setPaymentCheckout(order.id, "yoco", "ch_w");
    const event = (amount: number, type = "payment.succeeded") => ({
      type,
      payload: { id: "p_1", amount, currency: "ZAR", metadata: { checkoutId: "ch_w" } },
    });

    expect(await yoco.handleYocoEvent(event(order.totalCents, "payment.failed"))).toMatch(/ignored/);
    expect(await yoco.handleYocoEvent(event(order.totalCents + 1))).toMatch(/mismatch/);
    expect((await store.getOrder(order.id))!.status).toBe("pending_payment");

    expect(await yoco.handleYocoEvent(event(order.totalCents))).toMatch(/^paid/);
    expect(await yoco.handleYocoEvent(event(order.totalCents))).toMatch(/already paid/);
    expect(await yoco.handleYocoEvent({ type: "payment.succeeded", payload: { amount: 1, metadata: { checkoutId: "ch_none" } } })).toMatch(/no order/);
  });
});
