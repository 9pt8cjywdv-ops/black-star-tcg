import "server-only";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { matchesFilter, sortProducts, type Product, type ProductFilter } from "../catalog";
import { formatZar } from "../money";
import { shippingCentsFor } from "../pricing";
import { createAnonClient, createServiceClient, createUserClient } from "../supabase/server";
import {
  StoreError,
  type BidHistoryEntry,
  type Lot,
  type LotInput,
  type NewShopOrder,
  type Order,
  type OrderItem,
  type OrderStatus,
  type ProductInput,
} from "../types";
import type { DataStore, ShippingRules } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back untyped from PostgREST */

const toProduct = (r: any): Product => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  description: r.description,
  game: r.game,
  type: r.type,
  language: r.language,
  setName: r.set_name,
  imageUrl: r.image_url,
  priceCents: r.price_cents,
  compareAtCents: r.compare_at_cents,
  stock: r.stock,
  isPreorder: r.is_preorder,
  releaseDate: r.release_date,
  stockNote: r.stock_note ?? null,
  isFeatured: r.is_featured,
  isActive: r.is_active,
  sortOrder: r.sort_order,
});

const fromProduct = (p: ProductInput) => ({
  slug: p.slug,
  name: p.name,
  description: p.description,
  game: p.game,
  type: p.type,
  language: p.language,
  set_name: p.setName,
  image_url: p.imageUrl,
  price_cents: p.priceCents,
  compare_at_cents: p.compareAtCents,
  stock: p.stock,
  is_preorder: p.isPreorder,
  release_date: p.releaseDate,
  stock_note: p.stockNote,
  is_featured: p.isFeatured,
  is_active: p.isActive,
  sort_order: p.sortOrder,
});

const toItem = (r: any): OrderItem => ({
  id: r.id,
  productId: r.product_id,
  auctionId: r.auction_id,
  name: r.name,
  imageUrl: r.image_url,
  unitPriceCents: r.unit_price_cents,
  quantity: r.quantity,
});

const toOrder = (r: any): Order => ({
  id: r.id,
  orderNumber: r.order_number,
  userId: r.user_id,
  email: r.email,
  customerName: r.customer_name,
  phone: r.phone,
  source: r.source,
  auctionId: r.auction_id,
  shippingMethod: r.shipping_method,
  shippingAddress: r.shipping_address,
  subtotalCents: r.subtotal_cents,
  shippingCents: r.shipping_cents,
  donationCents: r.donation_cents ?? 0,
  totalCents: r.total_cents,
  status: r.status,
  fulfilmentNote: r.fulfilment_note,
  trackingNumber: r.tracking_number,
  paymentProvider: r.payment_provider,
  paymentReference: r.payment_reference,
  createdAt: r.created_at,
  paidAt: r.paid_at,
  items: (r.order_items ?? []).map(toItem),
});

const toLot = (r: any): Lot => ({
  id: r.id,
  lotNumber: r.lot_number,
  title: r.title,
  description: r.description,
  imageUrl: r.image_url,
  startingBidCents: r.starting_bid_cents,
  currentBidCents: r.current_bid_cents,
  currentBidderId: r.current_bidder_id,
  bidCount: r.bid_count,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  status: r.status,
  winnerOrderId: r.winner_order_id,
});

const fromLot = (l: LotInput) => ({
  lot_number: l.lotNumber,
  title: l.title,
  description: l.description,
  image_url: l.imageUrl,
  starting_bid_cents: l.startingBidCents,
  starts_at: l.startsAt,
  ends_at: l.endsAt,
  status: l.status,
});

/** Turns a database error into a StoreError (user-facing) or rethrows it (bug / outage). */
function fail(error: PostgrestError): never {
  if (error.code === "P0001" || error.code === "P0002" || error.code === "28000") {
    const min = /^Bid must be at least (\d+)$/.exec(error.message);
    throw new StoreError(min ? `Bid must be at least ${formatZar(Number(min[1]))}` : error.message);
  }
  if (error.code === "23505") throw new StoreError("That value is already used by another record");
  if (error.code === "23514") throw new StoreError("One of the values is not allowed");
  throw new Error(`Database error ${error.code}: ${error.message}`);
}

const ORDER_SELECT = "*, order_items(*)";

export class SupabaseStore implements DataStore {
  readonly kind = "supabase" as const;

  private get anon(): SupabaseClient {
    return createAnonClient();
  }
  private get service(): SupabaseClient {
    return createServiceClient();
  }

  async listProducts(filter: ProductFilter) {
    const db = filter.includeInactive ? this.service : this.anon;
    let q = db.from("products").select("*");
    if (!filter.includeInactive) q = q.eq("is_active", true);
    if (filter.game) q = q.eq("game", filter.game);
    if (filter.type) q = q.eq("type", filter.type);
    const { data, error } = await q.limit(1000);
    if (error) fail(error);
    // View rules (sealed / singles / pre-orders) are shared with the demo store.
    return sortProducts((data ?? []).map(toProduct).filter((p) => matchesFilter(p, filter)), filter.sort);
  }

  async getProductBySlug(slug: string) {
    const { data, error } = await this.anon.from("products").select("*").eq("slug", slug).maybeSingle();
    if (error) fail(error);
    return data ? toProduct(data) : null;
  }

  async getProductById(id: string) {
    const { data, error } = await this.service.from("products").select("*").eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toProduct(data) : null;
  }

  async getProductsByIds(ids: string[]) {
    if (ids.length === 0) return [];
    const { data, error } = await this.anon.from("products").select("*").in("id", ids);
    if (error) fail(error);
    return (data ?? []).map(toProduct);
  }

  async saveProduct(input: ProductInput) {
    const row = fromProduct(input);
    const q = input.id
      ? this.service.from("products").update(row).eq("id", input.id).select("*").single()
      : this.service.from("products").insert(row).select("*").single();
    const { data, error } = await q;
    if (error) fail(error);
    return toProduct(data);
  }

  async createShopOrder(input: NewShopOrder, rules: ShippingRules) {
    const { data, error } = await this.service.rpc("create_shop_order", {
      p_user_id: input.userId,
      p_email: input.email,
      p_customer_name: input.customerName,
      p_phone: input.phone,
      p_shipping_method: input.shippingMethod,
      p_shipping_address: input.shippingAddress,
      p_items: input.items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
      p_free_shipping_threshold_cents: rules.freeShippingThresholdCents,
      p_flat_shipping_cents: rules.flatShippingCents,
    });
    if (error) fail(error);
    const order = await this.getOrder((data as any).id);
    if (!order) throw new Error("Order vanished after creation");
    return order;
  }

  async getOrder(id: string) {
    const { data, error } = await this.service.from("orders").select(ORDER_SELECT).eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toOrder(data) : null;
  }

  async listOrdersForUser(userId: string) {
    const { data, error } = await this.service
      .from("orders")
      .select(ORDER_SELECT)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) fail(error);
    return (data ?? []).map(toOrder);
  }

  async listOrders(filter: { status?: OrderStatus } = {}) {
    let q = this.service.from("orders").select(ORDER_SELECT).order("created_at", { ascending: false }).limit(200);
    if (filter.status) q = q.eq("status", filter.status);
    const { data, error } = await q;
    if (error) fail(error);
    return (data ?? []).map(toOrder);
  }

  async setOrderShipping(
    orderId: string,
    shipping: Parameters<DataStore["setOrderShipping"]>[1],
    rules: ShippingRules,
  ) {
    const current = await this.getOrder(orderId);
    if (!current) throw new StoreError("Order not found");
    if (current.status !== "pending_payment") throw new StoreError("This order has already been paid");
    const shippingCents = shippingCentsFor(current.subtotalCents, rules);
    const { error } = await this.service
      .from("orders")
      .update({
        shipping_method: shipping.method,
        shipping_address: shipping.address,
        phone: shipping.phone,
        customer_name: shipping.customerName,
        shipping_cents: shippingCents,
        total_cents: current.subtotalCents + shippingCents + current.donationCents,
      })
      .eq("id", orderId)
      .eq("status", "pending_payment");
    if (error) fail(error);
    return (await this.getOrder(orderId))!;
  }

  async setOrderDonation(orderId: string, donationCents: number) {
    const current = await this.getOrder(orderId);
    if (!current) throw new StoreError("Order not found");
    if (current.status !== "pending_payment") throw new StoreError("This order has already been paid");
    const { error } = await this.service
      .from("orders")
      .update({ donation_cents: donationCents, total_cents: current.subtotalCents + current.shippingCents + donationCents })
      .eq("id", orderId)
      .eq("status", "pending_payment");
    if (error) fail(error);
    return (await this.getOrder(orderId))!;
  }

  async markOrderPaid(orderId: string, provider: string, reference: string) {
    const { error } = await this.service.rpc("mark_order_paid", {
      p_order_id: orderId,
      p_provider: provider,
      p_reference: reference,
    });
    if (error) fail(error);
    const order = (await this.getOrder(orderId))!;
    if (order.status === "paid") {
      // Confirmation to the customer and a heads-up to the shop; each is sent once.
      await import("../email").then((m) => m.emailOrderPaid(order)).catch((e) => console.error("Order email failed", e));
    }
    return order;
  }

  async setPaymentCheckout(orderId: string, provider: string, reference: string) {
    const { error } = await this.service
      .from("orders")
      .update({ payment_provider: provider, payment_reference: reference })
      .eq("id", orderId)
      .eq("status", "pending_payment");
    if (error) fail(error);
  }

  async findOrderByPaymentReference(provider: string, reference: string) {
    const { data, error } = await this.service
      .from("orders")
      .select(ORDER_SELECT)
      .eq("payment_provider", provider)
      .eq("payment_reference", reference)
      .maybeSingle();
    if (error) fail(error);
    return data ? toOrder(data) : null;
  }

  async getSetting(key: string) {
    const { data, error } = await this.service.from("app_settings").select("value").eq("key", key).maybeSingle();
    if (error) fail(error);
    return data ? (data as any).value as string : null;
  }

  async setSetting(key: string, value: string) {
    const { error } = await this.service
      .from("app_settings")
      .upsert({ key, value, updated_at: new Date().toISOString() });
    if (error) fail(error);
  }

  async updateOrderAdmin(orderId: string, patch: Parameters<DataStore["updateOrderAdmin"]>[1]) {
    const row: Record<string, unknown> = {};
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.trackingNumber !== undefined) row.tracking_number = patch.trackingNumber;
    if (patch.fulfilmentNote !== undefined) row.fulfilment_note = patch.fulfilmentNote;
    const { error } = await this.service.from("orders").update(row).eq("id", orderId);
    if (error) fail(error);
    const order = await this.getOrder(orderId);
    if (!order) throw new StoreError("Order not found");
    if (patch.trackingNumber && order.status !== "pending_payment") {
      await import("../email").then((m) => m.emailOrderShipped(order)).catch((e) => console.error("Shipping email failed", e));
    }
    return order;
  }

  async listLots({ includeDrafts }: { includeDrafts: boolean }) {
    const db = includeDrafts ? this.service : this.anon;
    const { data, error } = await db.from("auctions").select("*").order("lot_number");
    if (error) fail(error);
    return (data ?? []).map(toLot);
  }

  async getLot(id: string) {
    const { data, error } = await this.anon.from("auctions").select("*").eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toLot(data) : null;
  }

  async getBidHistory(lotId: string, limit = 10): Promise<BidHistoryEntry[]> {
    const { data, error } = await this.anon.rpc("auction_bid_history", { p_auction_id: lotId, p_limit: limit });
    if (error) fail(error);
    return (data ?? []).map((r: any) => ({ bidder: r.bidder, amountCents: r.amount_cents, createdAt: r.created_at }));
  }

  async placeBid(userId: string, lotId: string, amountCents: number) {
    // Runs as the signed-in user: the SQL function reads auth.uid() itself.
    const db = await createUserClient();
    const { data: auth } = await db.auth.getUser();
    if (!auth.user || auth.user.id !== userId) throw new StoreError("Please sign in to bid");
    const { error } = await db.rpc("place_bid", { p_auction_id: lotId, p_amount_cents: amountCents });
    if (error) fail(error);
    const lot = await this.getLot(lotId);
    if (!lot) throw new StoreError("Lot not found");
    return lot;
  }

  async saveLot(input: LotInput) {
    const row = fromLot(input);
    const q = input.id
      ? this.service.from("auctions").update(row).eq("id", input.id).select("*").single()
      : this.service.from("auctions").insert(row).select("*").single();
    const { data, error } = await q;
    if (error) fail(error);
    return toLot(data);
  }

  async settleLot(lotId: string, rules: ShippingRules) {
    const { data, error } = await this.service.rpc("settle_auction", {
      p_auction_id: lotId,
      p_free_shipping_threshold_cents: rules.freeShippingThresholdCents,
      p_flat_shipping_cents: rules.flatShippingCents,
    });
    if (error) fail(error);
    return toLot(data);
  }
}
