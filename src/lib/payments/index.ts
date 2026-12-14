import "server-only";
import { config } from "../config";
import type { Order } from "../types";

/**
 * A payment gateway. To add PayFast, Yoco or Ozow later, implement this interface and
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
    default:
      throw new PaymentsNotConfiguredError();
  }
}
