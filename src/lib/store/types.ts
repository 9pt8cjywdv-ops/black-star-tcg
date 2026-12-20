import type { Product, ProductFilter } from "../catalog";
import type {
  BidHistoryEntry,
  Lot,
  LotInput,
  NewShopOrder,
  Order,
  OrderStatus,
  ProductInput,
  ShippingAddress,
  ShippingMethod,
} from "../types";

export type ShippingRules = { freeShippingThresholdCents: number; flatShippingCents: number };

/**
 * Everything the app reads and writes. Two implementations:
 * - SupabaseStore: the real database (rules enforced by SQL functions and RLS)
 * - MemoryStore: built-in demo data, used when Supabase keys are not set
 *
 * Callers are responsible for auth checks (requireAdmin etc.) before calling admin methods.
 * Methods throw StoreError for user-facing problems.
 */
export interface DataStore {
  readonly kind: "supabase" | "memory";

  listProducts(filter: ProductFilter): Promise<Product[]>;
  getProductBySlug(slug: string): Promise<Product | null>;
  getProductById(id: string): Promise<Product | null>;
  getProductsByIds(ids: string[]): Promise<Product[]>;
  saveProduct(input: ProductInput): Promise<Product>;

  createShopOrder(input: NewShopOrder, rules: ShippingRules): Promise<Order>;
  getOrder(id: string): Promise<Order | null>;
  listOrdersForUser(userId: string): Promise<Order[]>;
  listOrders(filter?: { status?: OrderStatus }): Promise<Order[]>;
  setOrderShipping(
    orderId: string,
    shipping: { method: ShippingMethod; address: ShippingAddress | null; phone: string; customerName: string },
    rules: ShippingRules,
  ): Promise<Order>;
  /** Sets the optional charity donation on an unpaid order and updates its total. */
  setOrderDonation(orderId: string, donationCents: number): Promise<Order>;
  markOrderPaid(orderId: string, provider: string, reference: string): Promise<Order>;
  /** Records the gateway checkout started for an unpaid order. */
  setPaymentCheckout(orderId: string, provider: string, reference: string): Promise<void>;
  findOrderByPaymentReference(provider: string, reference: string): Promise<Order | null>;

  /** Server-only settings such as gateway webhook secrets. */
  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;
  updateOrderAdmin(
    orderId: string,
    patch: { status?: OrderStatus; trackingNumber?: string | null; fulfilmentNote?: string | null },
  ): Promise<Order>;

  listLots(opts: { includeDrafts: boolean }): Promise<Lot[]>;
  getLot(id: string): Promise<Lot | null>;
  getBidHistory(lotId: string, limit?: number): Promise<BidHistoryEntry[]>;
  /** Places a bid as `userId`. In Supabase mode the user's own session is used, so `userId` must match it. */
  placeBid(userId: string, lotId: string, amountCents: number): Promise<Lot>;
  saveLot(input: LotInput): Promise<Lot>;
  settleLot(lotId: string, rules: ShippingRules): Promise<Lot>;
}
