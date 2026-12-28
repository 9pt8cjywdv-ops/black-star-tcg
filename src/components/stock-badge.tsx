import type { StockTone } from "@/lib/product-view";

const DOT: Record<StockTone, string> = {
  green: "bg-green shadow-[0_0_10px_rgb(120_221_177/0.7)]",
  gold: "bg-gold shadow-[0_0_10px_rgb(245_206_83/0.6)]",
  blue: "bg-cyan shadow-[0_0_10px_rgb(57_133_255/0.7)]",
  grey: "bg-muted/60",
};
const TEXT: Record<StockTone, string> = { green: "text-green", gold: "text-gold", blue: "text-[#7fb0ff]", grey: "text-muted" };

export function StockBadge({ text, tone, className = "" }: { text: string; tone: StockTone; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-[13px] font-semibold ${TEXT[tone]} ${className}`}>
      <span className={`h-2 w-2 rounded-full ${DOT[tone]}`} aria-hidden="true" />
      {text}
    </span>
  );
}
