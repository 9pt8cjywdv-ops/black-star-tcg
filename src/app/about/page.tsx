import type { Metadata } from "next";
import Link from "next/link";
import { BUSINESS, CHARITY, charityNumbers } from "@/lib/business";

export const metadata: Metadata = {
  title: "About us",
  description: "Black Star TCG is a South African trading card shop in Centurion, selling Pokémon, One Piece and Dragon Ball cards.",
};

export default function AboutPage() {
  return (
    <div className="container-bst max-w-3xl pt-8 pb-12">
      <h1 className="font-display text-4xl font-bold">About Black Star TCG</h1>
      <div className="mt-5 flex flex-col gap-4 text-soft leading-relaxed">
        <p>
          Black Star TCG is a South African card shop based in Midstream, Centurion. We sell sealed Pokémon product, raw singles and
          graded slabs, with One Piece and Dragon Ball alongside.
        </p>
        <p>
          Everything we sell is genuine stock that we hold ourselves. Every item shows exactly how many we have, and anything that
          isn&apos;t here yet is clearly marked with when it arrives.
        </p>
        <p>
          We ship from Centurion to any Pudo locker or PostNet branch in South Africa, and your shipping price is worked out at checkout
          from what you order and where it&apos;s going. Orders are packed and dispatched within 2 working days.
        </p>
        <p>
          We support <strong className="text-text">{CHARITY.name}</strong>, {CHARITY.blurb}. At checkout you can choose to add a donation of
          R10 or more. It&apos;s entirely optional, every rand goes to {CHARITY.name}, and you can ask for a Section 18A tax certificate.
          {charityNumbers() && <span className="mt-1 block text-sm text-muted">{CHARITY.name}: {charityNumbers()}</span>}
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {[
          ["Shop", "Sealed, singles and slabs", "/shop"],
          ["Auctions", "Bid on graded cards", "/auctions"],
          ["Sell to us", "Cash or store credit", "/sell"],
        ].map(([t, d, href]) => (
          <Link key={href} href={href} className="card p-5 hover:border-gold">
            <span className="block font-display text-xl font-bold text-gold">{t}</span>
            <span className="text-sm text-soft">{d}</span>
          </Link>
        ))}
      </div>

      <section className="card mt-8 flex flex-col gap-2 p-6 text-sm text-soft">
        <span className="eyebrow text-cyan">Who we are</span>
        <p>
          {BUSINESS.tradingName} is operated by {BUSINESS.legalName}, registration number {BUSINESS.registrationNumber}, based in Gauteng.
          Questions? <Link href="/contact" className="underline hover:text-gold">Contact us</Link>.
        </p>
      </section>
    </div>
  );
}
