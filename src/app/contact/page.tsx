import type { Metadata } from "next";
import Link from "next/link";
import { BUSINESS } from "@/lib/business";

export const metadata: Metadata = { title: "Contact us" };

export default function ContactPage() {
  const whatsapp = `https://wa.me/${BUSINESS.phoneIntl.replace("+", "")}`;
  return (
    <div className="container-bst max-w-3xl pt-8 pb-12">
      <h1 className="font-display text-4xl font-bold">Contact us</h1>
      <p className="mt-3 text-soft">Questions about an order, a pre-order or an auction lot? We reply within 2 working days, usually sooner.</p>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="card flex flex-col gap-2 p-6">
          <span className="eyebrow text-cyan">Email</span>
          <a href={`mailto:${BUSINESS.email}`} className="font-semibold hover:text-gold">{BUSINESS.email}</a>
          <span className="text-sm text-muted">Include your order number if you have one.</span>
        </div>
        <div className="card flex flex-col gap-2 p-6">
          <span className="eyebrow text-cyan">Phone and WhatsApp</span>
          <a href={`tel:${BUSINESS.phoneIntl}`} className="font-semibold hover:text-gold">{BUSINESS.phone}</a>
          <a href={whatsapp} className="text-sm text-soft hover:text-gold">Message us on WhatsApp</a>
        </div>
      </div>

      <section className="card mt-4 flex flex-col gap-2 p-6">
        <span className="eyebrow text-cyan">Company details</span>
        <p className="text-soft">
          {BUSINESS.tradingName} is operated by <strong className="text-text">{BUSINESS.legalName}</strong>, registration number {BUSINESS.registrationNumber}.
          Director: {BUSINESS.director}.
        </p>
        <address className="not-italic text-soft">
          {BUSINESS.address.map((line) => (
            <span key={line} className="block">{line}</span>
          ))}
        </address>
        <p className="text-sm text-muted">
          This is our registered address for legal notices. We&apos;re online-only: no walk-ins. For returns, email us first and we&apos;ll arrange collection or tell you where to send it.
        </p>
      </section>

      <p className="mt-6 text-sm text-muted">
        See also our <Link href="/policies/returns" className="text-soft underline hover:text-gold">returns policy</Link> and{" "}
        <Link href="/policies/terms" className="text-soft underline hover:text-gold">terms of sale</Link>.
      </p>
    </div>
  );
}
