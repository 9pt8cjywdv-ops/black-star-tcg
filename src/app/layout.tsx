import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./globals.css";
import type { Metadata } from "next";
import { CartProvider } from "@/components/cart/cart-context";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StarBackdrop } from "@/components/star-backdrop";
import { config, isSupabaseConfigured } from "@/lib/config";
import { formatZar } from "@/lib/money";

export const metadata: Metadata = {
  metadataBase: new URL(config.siteUrl),
  title: { default: "Black Star TCG — Pokémon, One Piece, Dragon Ball & sports cards", template: "%s · Black Star TCG" },
  description:
    "Sealed booster boxes, singles, graded slabs and a weekly auction house. Pokémon, One Piece, Dragon Ball and sports cards, shipped from South Africa.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const freeShipping = `Free shipping on orders over ${formatZar(config.freeShippingThresholdCents)} · Dispatched in 24–48 hours anywhere in South Africa`;
  return (
    <html lang="en-ZA">
      <body className="relative isolate min-h-screen">
        <StarBackdrop />
        <CartProvider>
          {!isSupabaseConfigured && (
            <div className="bg-cyan-deep px-4 py-1.5 text-center text-xs text-soft">
              Demo mode: built-in sample data, resets on restart. Connect Supabase to go live.
            </div>
          )}
          <SiteHeader freeShippingText={freeShipping} />
          <main>{children}</main>
          <SiteFooter />
        </CartProvider>
      </body>
    </html>
  );
}
