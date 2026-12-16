import "server-only";
import { config } from "../config";
import type { Order } from "../types";
import { startYocoCheckout } from "./yoco";

/**
 * A payment gateway. To add another gateway (PayFast, Ozow), implement this interface and
 * return it from getPaymentProvider(). Confirm payment server-to-server (webhook / ITN)
 * and then call store.markOrderPaid(): never trust the browser's return URL alone.
 */
export interface PaymentProvider {
  readonly id: string;
  readonly label: string;
  /** Returns where to send the shopper to pay. */
  startPayment(order: Order): Promise<{ redirectUrl: string }>;
}

/** Test gateway: a page with a "complete test payment" button. Disabled in production. */
const mockProvider: PaymentProvider = {
  id: "mock",
  label: "Test payment",
  async startPayment(order) {
    return { redirectUrl: `/checkout/pay/${order.id}` };
  },
};

/** Yoco hosted checkout: card, Apple Pay and Google Pay. */
const yocoProvider: PaymentProvider = {
  id: "yoco",
  label: "Card, Apple Pay or Google Pay",
  startPayment: startYocoCheckout,
};

export class PaymentsNotConfiguredError extends Error {
  constructor() {
    super(
      "No live payment gateway is configured. Set PAYMENT_PROVIDER to a real gateway, or set ALLOW_MOCK_PAYMENTS=true for a test deployment.",
    );
  }
}

export function getPaymentProvider(): PaymentProvider {
  switch (config.paymentProvider) {
    case "mock":
      if (!config.allowMockPayments) throw new PaymentsNotConfiguredError();
      return mockProvider;
    case "yoco":
      if (!config.yocoSecretKey) throw new PaymentsNotConfiguredError();
      return yocoProvider;
    default:
      throw new PaymentsNotConfiguredError();
  }
}
