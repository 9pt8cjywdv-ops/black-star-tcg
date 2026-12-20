import { CHARITY } from "@/lib/business";
import { formatZar } from "@/lib/money";
import type { Order } from "@/lib/types";

export const STATUS_LABELS: Record<Order["status"], string> = {
  pending_payment: "Awaiting payment",
  paid: "Paid",
  fulfilled: "Shipped",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export function OrderSummary({ order }: { order: Order }) {
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {order.items.map((i) => (
          <li key={i.id} className="flex items-center gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-panel-2">
              {i.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- small thumbnail
                <img src={i.imageUrl} alt="" className="h-full w-full object-contain" />
              )}
            </div>
            <span className="flex-1 text-soft">
              {i.quantity} × {i.name}
            </span>
            <span className="font-semibold">{formatZar(i.unitPriceCents * i.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="flex flex-col gap-2 border-t border-line pt-4 text-[15px]">
        <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatZar(order.subtotalCents)}</dd></div>
        <div className="flex justify-between">
          <dt className="text-muted">Shipping</dt>
          <dd className="text-right">{order.shippingCents > 0 ? formatZar(order.shippingCents) : "—"}</dd>
        </div>
        {order.donationCents > 0 && (
          <div className="flex justify-between"><dt className="text-muted">Donation to {CHARITY.name}</dt><dd>{formatZar(order.donationCents)}</dd></div>
        )}
        <div className="flex justify-between text-xl font-bold"><dt>Total</dt><dd className="text-gold">{formatZar(order.totalCents)}</dd></div>
      </dl>
    </div>
  );
}
