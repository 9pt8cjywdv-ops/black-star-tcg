import { createHash } from "node:crypto";
import { checkBid, closingTimeAfterBid, lotPhase, nextFridayCloseIso } from "../auction-rules";
import { matchesFilter, sortProducts, type Product, type ProductFilter } from "../catalog";
import { shippingCentsFor } from "../pricing";
import { SEED_LOTS, SEED_PRODUCTS } from "../seed";
import {
  StoreError,
  type BidHistoryEntry,
  type Lot,
  type LotInput,
  type NewShopOrder,
  type Order,
  type OrderStatus,
  type ProductInput,
} from "../types";
import type { DataStore, ShippingRules } from "./types";

/** Same input, same id: cached pages and the live store agree on ids across processes. */
function stableId(key: string): string {
  const h = createHash("sha256").update(`bst-demo:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

type Bid = { lotId: string; userId: string; handle: string; amountCents: number; createdAt: string };

/**
 * In-process demo store. Data resets when the server restarts. Mirrors the SQL rules so the
 * demo behaves like production; the SQL is the source of truth.
 */
export class MemoryStore implements DataStore {
  readonly kind = "memory" as const;
  private products = new Map<string, Product>();
  private orders = new Map<string, Order>();
  private lots = new Map<string, Lot>();
  private bids: Bid[] = [];
  private users = new Map<string, { email: string; name: string }>();
  private orderSeq = 1001;
  private settings = new Map<string, string>();

  constructor(now: Date = new Date()) {
    SEED_PRODUCTS.forEach((p, i) => {
      const id = stableId(`product:${p.slug}`);
      this.products.set(id, {
        ...p,
        id,
        compareAtCents: p.compareAtCents ?? null,
        releaseDate: p.releaseDate ?? null,
        stockNote: null,
        isActive: true,
        sortOrder: i,
      });
    });
    const endsAt = nextFridayCloseIso(now);
    SEED_LOTS.forEach((l) => {
      const id = stableId(`lot:${l.lotNumber}`);
      this.lots.set(id, {
        ...l,
        id,
        currentBidCents: null,
        currentBidderId: null,
        bidCount: 0,
        startsAt: now.toISOString(),
        endsAt,
        status: "published",
        winnerOrderId: null,
      });
    });
  }

  /** Demo only: remembers who a user is, for masked bid history and auction orders. */
  registerUser(userId: string, email: string, name: string) {
    this.users.set(userId, { email, name });
  }
  private handleFor(userId: string) {
    const u = this.users.get(userId);
    return (u?.name || u?.email.split("@")[0] || "bidder").trim() || "bidder";
  }

  async listProducts(filter: ProductFilter) {
    const list = [...this.products.values()].filter((p) => matchesFilter(p, filter));
    return sortProducts(list, filter.sort);
  }
  async getProductBySlug(slug: string) {
    return [...this.products.values()].find((p) => p.slug === slug) ?? null;
  }
  async getProductById(id: string) {
    return this.products.get(id) ?? null;
  }
  async getProductsByIds(ids: string[]) {
    return ids.map((id) => this.products.get(id)).filter((p): p is Product => Boolean(p));
  }
  async saveProduct(input: ProductInput) {
    const clash = [...this.products.values()].find((p) => p.slug === input.slug && p.id !== input.id);
    if (clash) throw new StoreError("Another product already uses that URL slug");
    const id = input.id ?? crypto.randomUUID();
    if (input.id && !this.products.has(input.id)) throw new StoreError("Product not found");
    const product: Product = { ...input, id };
    this.products.set(id, product);
    return product;
  }

  async createShopOrder(input: NewShopOrder, rules: ShippingRules) {
    if (input.items.length === 0) throw new StoreError("Your cart is empty");
    let subtotal = 0;
    const items = input.items.map((line) => {
      const p = this.products.get(line.productId);
      if (!p || !p.isActive) throw new StoreError("A product in your cart is no longer available");
      if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) {
        throw new StoreError(`Invalid quantity for ${p.name}`);
      }
      if (line.quantity > p.stock) throw new StoreError(`Only ${p.stock} left of ${p.name}`);
      subtotal += p.priceCents * line.quantity;
      return {
        id: crypto.randomUUID(),
        productId: p.id,
        auctionId: null,
        name: p.name,
        imageUrl: p.imageUrl,
        unitPriceCents: p.priceCents,
        quantity: line.quantity,
      };
    });
    const shipping = shippingCentsFor(subtotal, rules);
    const order: Order = {
      id: crypto.randomUUID(),
      orderNumber: `BST-${this.orderSeq++}`,
      userId: input.userId,
      email: input.email.trim().toLowerCase(),
      customerName: input.customerName.trim(),
      phone: input.phone.trim(),
      source: "shop",
      auctionId: null,
      shippingMethod: input.shippingMethod,
      shippingAddress: input.shippingAddress,
      subtotalCents: subtotal,
      shippingCents: shipping,
      donationCents: 0,
      totalCents: subtotal + shipping,
      status: "pending_payment",
      fulfilmentNote: null,
      trackingNumber: null,
      paymentProvider: null,
      paymentReference: null,
      createdAt: new Date().toISOString(),
      paidAt: null,
      items,
    };
    this.orders.set(order.id, order);
    return structuredClone(order);
  }

  async getOrder(id: string) {
    const o = this.orders.get(id);
    return o ? structuredClone(o) : null;
  }
  async listOrdersForUser(userId: string) {
    return [...this.orders.values()]
      .filter((o) => o.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => structuredClone(o));
  }
  async listOrders(filter: { status?: OrderStatus } = {}) {
    return [...this.orders.values()]
      .filter((o) => !filter.status || o.status === filter.status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => structuredClone(o));
  }

  async setOrderShipping(
    orderId: string,
    shipping: Parameters<DataStore["setOrderShipping"]>[1],
    rules: ShippingRules,
  ) {
    const o = this.orders.get(orderId);
    if (!o) throw new StoreError("Order not found");
    if (o.status !== "pending_payment") throw new StoreError("This order has already been paid");
    o.shippingMethod = shipping.method;
    o.shippingAddress = shipping.address;
    o.phone = shipping.phone;
    o.customerName = shipping.customerName;
    o.shippingCents = shippingCentsFor(o.subtotalCents, rules);
    o.totalCents = o.subtotalCents + o.shippingCents + o.donationCents;
    return structuredClone(o);
  }

  async setOrderDonation(orderId: string, donationCents: number) {
    const o = this.orders.get(orderId);
    if (!o) throw new StoreError("Order not found");
    if (o.status !== "pending_payment") throw new StoreError("This order has already been paid");
    o.donationCents = donationCents;
    o.totalCents = o.subtotalCents + o.shippingCents + donationCents;
    return structuredClone(o);
  }

  async markOrderPaid(orderId: string, provider: string, reference: string) {
    const o = this.orders.get(orderId);
    if (!o) throw new StoreError("Order not found");
    if (o.status !== "pending_payment") return structuredClone(o);
    const short: string[] = [];
    for (const item of o.items) {
      if (!item.productId) continue;
      const p = this.products.get(item.productId);
      if (p && p.stock >= item.quantity) p.stock -= item.quantity;
      else short.push(item.name);
    }
    o.status = "paid";
    o.paidAt = new Date().toISOString();
    o.paymentProvider = provider;
    o.paymentReference = reference;
    if (short.length) o.fulfilmentNote = `STOCK SHORT: ${short.join("; ")}; `;
    return structuredClone(o);
  }

  async setPaymentCheckout(orderId: string, provider: string, reference: string) {
    const o = this.orders.get(orderId);
    if (!o || o.status !== "pending_payment") return;
    o.paymentProvider = provider;
    o.paymentReference = reference;
  }

  async findOrderByPaymentReference(provider: string, reference: string) {
    for (const o of this.orders.values()) {
      if (o.paymentProvider === provider && o.paymentReference === reference) return structuredClone(o);
    }
    return null;
  }

  async getSetting(key: string) {
    return this.settings.get(key) ?? null;
  }

  async setSetting(key: string, value: string) {
    this.settings.set(key, value);
  }

  async updateOrderAdmin(orderId: string, patch: Parameters<DataStore["updateOrderAdmin"]>[1]) {
    const o = this.orders.get(orderId);
    if (!o) throw new StoreError("Order not found");
    if (patch.status !== undefined) o.status = patch.status;
    if (patch.trackingNumber !== undefined) o.trackingNumber = patch.trackingNumber;
    if (patch.fulfilmentNote !== undefined) o.fulfilmentNote = patch.fulfilmentNote;
    return structuredClone(o);
  }

  async listLots({ includeDrafts }: { includeDrafts: boolean }) {
    return [...this.lots.values()]
      .filter((l) => includeDrafts || l.status === "published" || l.status === "settled")
      .sort((a, b) => a.lotNumber - b.lotNumber)
      .map((l) => ({ ...l }));
  }
  async getLot(id: string) {
    const l = this.lots.get(id);
    return l ? { ...l } : null;
  }
  async getBidHistory(lotId: string, limit = 10): Promise<BidHistoryEntry[]> {
    // Bids are appended in time order, so reversing gives newest first even within one millisecond.
    return [...this.bids]
      .reverse()
      .filter((b) => b.lotId === lotId)
      .slice(0, Math.min(Math.max(limit, 1), 50))
      .map((b) => ({
        bidder: `${b.handle.slice(0, 1)}***${b.handle.slice(-1)}`,
        amountCents: b.amountCents,
        createdAt: b.createdAt,
      }));
  }

  async placeBid(userId: string, lotId: string, amountCents: number) {
    const lot = this.lots.get(lotId);
    if (!lot) throw new StoreError("This lot is not open for bidding");
    const now = Date.now();
    const check = checkBid(lot, userId, amountCents, now);
    if (!check.ok) throw new StoreError(check.message);
    const createdAt = new Date(now).toISOString();
    this.bids.push({ lotId, userId, handle: this.handleFor(userId), amountCents, createdAt });
    lot.currentBidCents = amountCents;
    lot.currentBidderId = userId;
    lot.bidCount += 1;
    lot.endsAt = closingTimeAfterBid(lot.endsAt, now);
    return { ...lot };
  }

  async saveLot(input: LotInput) {
    const clash = [...this.lots.values()].find((l) => l.lotNumber === input.lotNumber && l.id !== input.id);
    if (clash) throw new StoreError(`Lot number ${input.lotNumber} is already used`);
    if (Date.parse(input.endsAt) <= Date.parse(input.startsAt)) {
      throw new StoreError("The closing time must be after the opening time");
    }
    if (input.id) {
      const existing = this.lots.get(input.id);
      if (!existing) throw new StoreError("Lot not found");
      Object.assign(existing, input);
      return { ...existing };
    }
    const lot: Lot = {
      ...input,
      id: crypto.randomUUID(),
      currentBidCents: null,
      currentBidderId: null,
      bidCount: 0,
      winnerOrderId: null,
    };
    this.lots.set(lot.id, lot);
    return { ...lot };
  }

  async settleLot(lotId: string, rules: ShippingRules) {
    const lot = this.lots.get(lotId);
    if (!lot) throw new StoreError("Lot not found");
    if (lot.status !== "published") return { ...lot };
    if (lotPhase(lot) !== "ended") throw new StoreError(`Lot ${lot.lotNumber} has not closed yet`);
    if (lot.currentBidderId && lot.currentBidCents !== null) {
      const shipping = shippingCentsFor(lot.currentBidCents, rules);
      const order: Order = {
        id: crypto.randomUUID(),
        orderNumber: `BST-${this.orderSeq++}`,
        userId: lot.currentBidderId,
        email: this.users.get(lot.currentBidderId)?.email ?? "",
        customerName: this.users.get(lot.currentBidderId)?.name ?? "",
        phone: "",
        source: "auction",
        auctionId: lot.id,
        shippingMethod: null,
        shippingAddress: null,
        subtotalCents: lot.currentBidCents,
        shippingCents: shipping,
      donationCents: 0,
        totalCents: lot.currentBidCents + shipping,
        status: "pending_payment",
        fulfilmentNote: null,
        trackingNumber: null,
        paymentProvider: null,
        paymentReference: null,
        createdAt: new Date().toISOString(),
        paidAt: null,
        items: [
          {
            id: crypto.randomUUID(),
            productId: null,
            auctionId: lot.id,
            name: `Lot ${lot.lotNumber} — ${lot.title}`,
            imageUrl: lot.imageUrl,
            unitPriceCents: lot.currentBidCents,
            quantity: 1,
          },
        ],
      };
      this.orders.set(order.id, order);
      lot.winnerOrderId = order.id;
    }
    lot.status = "settled";
    return { ...lot };
  }

  /** Demo/test helper: changes a lot's times directly. */
  _setLotTimes(lotId: string, startsAt: string, endsAt: string) {
    const l = this.lots.get(lotId);
    if (l) Object.assign(l, { startsAt, endsAt });
  }
}
