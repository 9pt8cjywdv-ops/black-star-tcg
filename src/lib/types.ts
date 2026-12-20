import type { Product } from "./catalog";

export type OrderStatus = "pending_payment" | "paid" | "fulfilled" | "cancelled" | "refunded";
export type ShippingMethod = "courier" | "collection";

export type ShippingAddress = {
  line1: string;
  line2?: string;
  suburb?: string;
  city: string;
  province: string;
  postalCode: string;
  /** Pudo locker or PostNet branch delivery; line1 then holds the locker or branch. */
  service?: "pudo" | "postnet";
  /** Pudo locker code the customer picked. */
  terminalId?: string;
  /** How the order was packed for shipping, e.g. "1 × Pudo M box, 2.1 kg". */
  parcels?: string;
};

export type OrderItem = {
  id: string;
  productId: string | null;
  auctionId: string | null;
  name: string;
  imageUrl: string | null;
  unitPriceCents: number;
  quantity: number;
};

export type Order = {
  id: string;
  orderNumber: string;
  userId: string | null;
  email: string;
  customerName: string;
  phone: string;
  source: "shop" | "auction" | "pack";
  auctionId: string | null;
  shippingMethod: ShippingMethod | null;
  shippingAddress: ShippingAddress | null;
  subtotalCents: number;
  shippingCents: number;
  /** Optional donation to Limitless Tomorrow, included in totalCents. */
  donationCents: number;
  totalCents: number;
  status: OrderStatus;
  fulfilmentNote: string | null;
  trackingNumber: string | null;
  paymentProvider: string | null;
  paymentReference: string | null;
  createdAt: string;
  paidAt: string | null;
  items: OrderItem[];
};

export type Lot = {
  id: string;
  lotNumber: number;
  title: string;
  description: string;
  imageUrl: string | null;
  startingBidCents: number;
  currentBidCents: number | null;
  currentBidderId: string | null;
  bidCount: number;
  startsAt: string;
  endsAt: string;
  status: "draft" | "published" | "settled" | "cancelled";
  winnerOrderId: string | null;
};

export type BidHistoryEntry = { bidder: string; amountCents: number; createdAt: string };

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
};

export type CartLine = { productId: string; quantity: number };

export type NewShopOrder = {
  userId: string | null;
  email: string;
  customerName: string;
  phone: string;
  shippingMethod: ShippingMethod;
  shippingAddress: ShippingAddress | null;
  items: CartLine[];
};

export type ProductInput = Omit<Product, "id"> & { id?: string };
export type LotInput = Pick<
  Lot,
  "lotNumber" | "title" | "description" | "imageUrl" | "startingBidCents" | "startsAt" | "endsAt" | "status"
> & { id?: string };

/** A user-facing failure (bad input, sold out, outbid). Its message is safe to show. */
export class StoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StoreError";
  }
}
