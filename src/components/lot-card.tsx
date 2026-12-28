import Link from "next/link";
import { formatZar } from "@/lib/money";
import type { Lot } from "@/lib/types";
import { Countdown } from "./countdown";
import { ProductImage } from "./product-image";

export function LotCard({ lot }: { lot: Lot }) {
  return (
    <Link href={`/auctions/${lot.id}`} className="group flex gap-4 rounded-[20px] border border-line-hi/70 bg-panel-2/95 p-4 backdrop-blur-sm transition duration-300 ease-(--ease-premium) hover:border-cyan/60 hover:shadow-[0_18px_40px_-18px_rgb(57_133_255/0.45)]">
      <div className="relative h-32 w-28 shrink-0 overflow-hidden rounded-xl bg-white p-1.5 transition-transform duration-500 group-hover:scale-[1.03]">
        <ProductImage src={lot.imageUrl} alt="" sizes="96px" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="eyebrow text-[11px] text-muted">Lot {lot.lotNumber}</span>
        <span className="line-clamp-2 font-display leading-snug font-bold transition-colors group-hover:text-gold">{lot.title}</span>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-xs text-muted">{lot.currentBidCents === null ? "Starting bid" : "Current bid"}</span>
            <span className="font-display text-lg font-bold text-gold">
              {formatZar(lot.currentBidCents ?? lot.startingBidCents)}
            </span>
          </div>
          {lot.status === "published" ? (
            <Countdown endsAt={lot.endsAt} className="rounded-md border border-cyan/30 bg-cyan/10 px-2 py-0.5 font-display text-[13px] text-[#9cc2ff] tabular-nums" />
          ) : (
            <span className="text-sm text-muted">Closed</span>
          )}
        </div>
      </div>
    </Link>
  );
}
