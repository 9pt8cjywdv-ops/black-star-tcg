import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./globals.css";
import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { CartProvider } from "@/components/cart/cart-context";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { config, isSupabaseConfigured } from "@/lib/config";

export const metadata: Metadata = {
  metadataBase: new URL(config.siteUrl),
  title: { default: "Black Star TCG — Pokémon, One Piece, Dragon Ball & sports cards", template: "%s · Black Star TCG" },
  description:
    "Sealed booster boxes, singles, graded slabs and a weekly auction house. Pokémon, One Piece, Dragon Ball and sports cards, shipped from South Africa.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const freeShipping = "Pudo locker or PostNet delivery anywhere in South Africa · Dispatched in 24–48 hours";
  return (
    <html lang="en-ZA">
      <body className="relative isolate min-h-screen">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
          {/* Blurred copy fills any gap; the sharp copy shows the whole artwork uncropped. */}
          <div className="absolute inset-0 scale-110 bg-[url('/page-bg.webp')] bg-cover bg-center blur-2xl" />
          <div className="absolute inset-0 bg-[url('/page-bg.webp')] bg-cover bg-center bg-no-repeat md:bg-contain" />
          <div className="absolute inset-0 bg-[#0b0b12]/70" />
        </div>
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
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
