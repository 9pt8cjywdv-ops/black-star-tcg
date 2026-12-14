import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

// DRAFTS. Have these checked against the Consumer Protection Act, the ECT Act and POPIA
// before launch, and fill in the bracketed details.
const POLICIES: Record<string, { title: string; body: string[] }> = {
  shipping: {
    title: "Shipping",
    body: [
      "Orders are dispatched within 24–48 hours (working days) by tracked courier anywhere in South Africa.",
      "Shipping is free on orders over R2,000. Below that, a flat fee is shown at checkout.",
      "Cards ship sleeved and top-loaded; sealed product ships boxed. Graded slabs ship insured.",
    ],
  },
  returns: {
    title: "Returns",
    body: [
      "Sealed product can be returned unopened within [7] days of delivery for a refund, less return shipping, unless it arrived damaged or was not what you ordered.",
      "Opened packs and singles can't be returned, because their contents can't be verified, except where the law gives you that right.",
      "To start a return, email [support@yourdomain] with your order number.",
    ],
  },
  "pre-orders": {
    title: "Pre-order policy",
    body: [
      "Pre-orders are paid in full when you order and ship as soon as stock reaches us.",
      "Release dates come from the publisher and can move. If a release is delayed we'll email you, and you can cancel for a full refund.",
      "If our allocation is cut, orders are filled in the order they were placed and the rest are refunded in full.",
    ],
  },
  auctions: {
    title: "Auction rules",
    body: [
      "Lots have no reserve. The highest bid when bidding closes wins.",
      "A bid in the last 2 minutes extends that lot by 2 minutes, so nobody can be sniped.",
      "Bids are binding. Winners must pay within 48 hours of the lot closing, or the lot may be offered to the next bidder and the account restricted.",
      "Bidder names are shown masked in the bid history.",
    ],
  },
  privacy: {
    title: "Privacy (POPIA)",
    body: [
      "We collect your name, email, phone number and delivery address to process orders and auction wins, and nothing more than we need.",
      "We share delivery details only with our courier and payment details only with our payment provider. We never sell your data.",
      "You can ask to see, correct or delete your information by emailing [privacy@yourdomain]. Our Information Officer is [name].",
    ],
  },
  terms: {
    title: "Terms of sale",
    body: [
      "Prices are in Rand and include VAT where applicable. Orders are confirmed once payment is received.",
      "If a product sells out between checkout and payment, we'll refund that item in full.",
      "[Company name and registration number], [physical address], [contact email and phone].",
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(POLICIES).map((slug) => ({ slug }));
}

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = POLICIES[(await params).slug];
  return { title: p?.title ?? "Policy" };
}

export default function PolicyPage({ params }: { params: Params }) {
  return (
    <div className="container-bst max-w-3xl pt-8 pb-12">
      <Suspense fallback={null}>
        <Policy params={params} />
      </Suspense>
    </div>
  );
}

async function Policy({ params }: { params: Params }) {
  const policy = POLICIES[(await params).slug];
  if (!policy) notFound();
  return (
    <article className="flex flex-col gap-4">
      <h1 className="font-display text-4xl font-bold">{policy.title}</h1>
      {policy.body.map((p) => (
        <p key={p} className="leading-relaxed text-soft">{p}</p>
      ))}
    </article>
  );
}
