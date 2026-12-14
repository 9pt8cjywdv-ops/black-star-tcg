import Link from "next/link";
import { formatZar } from "@/lib/money";
import type { Lot } from "@/lib/types";
import { Countdown } from "./countdown";
import { ProductImage } from "./product-image";

export function LotCard({ lot }: { lot: Lot }) {
  return (
    <Link href={`/auctions/${lot.id}`} className="card flex gap-4 p-4 hover:border-cyan">
      <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-xl bg-panel-2">
        <ProductImage src={lot.imageUrl} alt="" sizes="96px" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-xs text-muted">Lot {lot.lotNumber}</span>
        <span className="leading-snug font-semibold">{lot.title}</span>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-xs text-muted">{lot.currentBidCents === null ? "Starting bid" : "Current bid"}</span>
            <span className="font-display text-lg font-bold text-gold">
              {formatZar(lot.currentBidCents ?? lot.startingBidCents)}
            </span>
          </div>
          {lot.status === "published" ? (
            <Countdown endsAt={lot.endsAt} className="font-display text-sm text-cyan" />
          ) : (
            <span className="text-sm text-muted">Closed</span>
          )}
        </div>
      </div>
    </Link>
  );
}
