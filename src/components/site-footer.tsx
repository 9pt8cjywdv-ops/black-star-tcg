import Link from "next/link";
import { BUSINESS } from "@/lib/business";
import { NewsletterForm } from "./signup-forms";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-ink/85 backdrop-blur-md">
      <div className="container-bst border-b border-line py-8 text-sm text-muted">
        <div className="max-w-xl">
          <NewsletterForm />
        </div>
      </div>
      <div className="container-bst grid gap-8 py-10 text-sm text-muted md:grid-cols-4">
        <div className="flex flex-col gap-2">
          <span className="font-display text-base font-bold text-text">
            BLACK STAR <span className="text-gold">TCG</span>
          </span>
          <span>Pokémon, One Piece, Dragon Ball and sports cards, shipped from South Africa.</span>
          <a href={`mailto:${BUSINESS.email}`} className="hover:text-gold">{BUSINESS.email}</a>
          <a href={`tel:${BUSINESS.phoneIntl}`} className="hover:text-gold">{BUSINESS.phone}</a>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-semibold text-text">Shop</span>
          <Link href="/shop?view=sealed" className="hover:text-gold">Sealed</Link>
          <Link href="/shop?view=singles" className="hover:text-gold">Singles &amp; graded</Link>
          <Link href="/shop?view=preorders" className="hover:text-gold">Pre-orders</Link>
          <Link href="/auctions" className="hover:text-gold">Auction house</Link>
          <Link href="/raffle" className="hover:text-gold">Monthly raffle</Link>
          <Link href="/news" className="hover:text-gold">Pokémon news</Link>
          <Link href="/sell" className="hover:text-gold">Sell your cards</Link>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-semibold text-text">Help</span>
          <Link href="/policies/shipping" className="hover:text-gold">Shipping</Link>
          <Link href="/policies/returns" className="hover:text-gold">Returns</Link>
          <Link href="/policies/pre-orders" className="hover:text-gold">Pre-order policy</Link>
          <Link href="/policies/auctions" className="hover:text-gold">Auction rules</Link>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-semibold text-text">Company</span>
          <Link href="/about" className="hover:text-gold">About us</Link>
          <Link href="/contact" className="hover:text-gold">Contact us</Link>
          <Link href="/policies/privacy" className="hover:text-gold">Privacy (POPIA)</Link>
          <Link href="/policies/terms" className="hover:text-gold">Terms of sale</Link>
        </div>
      </div>
      <div className="container-bst border-t border-line py-5 text-xs text-muted">
        © {BUSINESS.tradingName}. Operated by {BUSINESS.legalName}, Reg. {BUSINESS.registrationNumber}. Payments by {BUSINESS.paymentGateway}.
      </div>
    </footer>
  );
}
