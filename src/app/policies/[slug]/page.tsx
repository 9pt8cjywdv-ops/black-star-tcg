import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ADDRESS_ONE_LINE, BUSINESS } from "@/lib/business";

// Written for the Consumer Protection Act (CPA), the ECT Act and POPIA.
// Have an attorney review them before trading at volume.
const R = BUSINESS.returnDays;
const POLICIES: Record<string, { title: string; body: string[] }> = {
  shipping: {
    title: "Shipping",
    body: [
      "Orders ship tracked to a Pudo locker or PostNet branch of your choice, anywhere in South Africa. Orders are dispatched within 2 working days of payment, and you'll get the tracking number by email.",
      "Orders ship from Midstream, Centurion. Shipping is worked out at checkout from the size and weight of your order and the locker or branch you choose, and is paid together with your order. PostNet2PostNet costs R99 for cards up to 2 kg, R109 up to 5 kg and R25 for each extra kg. Pudo locker prices come straight from Pudo.",
      "Singles ship sleeved and top-loaded, sealed product ships boxed, and graded slabs ship insured.",
      "Pre-orders ship when stock reaches us (see the pre-order policy).",
    ],
  },
  returns: {
    title: "Returns and refunds",
    body: [
      `Changed your mind? You can cancel and return any item within ${R} days of receiving it, without giving a reason (ECT Act, section 44). It must be unopened and in its original condition, with any factory seal intact. We refund the full price within 30 days of receiving it back. The only cost to you is returning it to us.`,
      "Opened booster packs and boxes can't be returned for a change of mind, because their contents can't be checked. Singles and graded cards can be returned within the same window if they come back in the same condition, in their sleeve, top-loader or slab.",
      "Faulty, damaged or wrong item? Under the Consumer Protection Act you can choose a repair, replacement or refund within 6 months of delivery. Tell us within 24 hours of delivery if the parcel arrives damaged, with photos, and we'll arrange collection at our cost.",
      `To start a return, email ${BUSINESS.email} with your order number. Please don't send or drop off parcels before we've confirmed the return.`,
      "Auction lots are sold by auction, so the change-of-mind cooling-off period doesn't apply to them. Faulty or misdescribed lots are still covered.",
    ],
  },
  "pre-orders": {
    title: "Pre-order policy",
    body: [
      "Pre-orders are paid in full when you order and ship as soon as stock reaches us.",
      "Release dates come from the publisher and can move. If a release is delayed by more than 30 days we'll email you, and you can cancel for a full refund.",
      "If our allocation is cut, orders are filled in the order they were placed and the rest are refunded in full.",
    ],
  },
  raffle: {
    title: "Monthly raffle rules",
    body: [
      `Promoter: ${BUSINESS.legalName}, trading as Black Star TCG. This is a promotional competition run under section 36 of the Consumer Protection Act and its regulations.`,
      "How to enter: every paid order placed on blackstartcg.co.za while a raffle is open earns one entry for every full R500 of products in the order (for example R1,200 earns 2 entries). Shipping does not count. Entries are added automatically when payment is confirmed. There is no charge to enter, and no prices are raised for the raffle.",
      "Each raffle's prize, opening time and closing time are shown on the raffle page. Orders paid after the closing time count towards the next raffle, if one is running.",
      "Cancelled or refunded orders lose their entries if the draw has not yet taken place.",
      "The winner is drawn at random by computer after the raffle closes, with each entry having an equal chance. The draw is overseen by an independent person as the regulations require, and the result is final.",
      "The winner is contacted by email and phone using the details on their order and must claim the prize within 14 days. The prize is shipped free within South Africa. It can't be exchanged for cash.",
      "Entrants must be 18 or older and live in South Africa. Our directors, employees, agents and suppliers, and their spouses, partners and family members living with them, may not win.",
      "We publish the winner's first name and surname initial on the raffle page. A winner may refuse to have their name or picture published without losing the prize.",
      `Copies of these rules are available free of charge on request from ${BUSINESS.email}. Records of each raffle are kept for at least 3 years.`,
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
      `We share delivery details only with our courier, and payments go through ${BUSINESS.paymentGateway}, which handles your card details. We never see or store your full card number, and we never sell your data.`,
      "We keep order records for 5 years, as tax law requires, and delete other personal information when it's no longer needed.",
      `You can ask to see, correct or delete your information, or object to how we use it, by emailing ${BUSINESS.email}. Our Information Officer is ${BUSINESS.informationOfficer}. You may also complain to the Information Regulator (inforegulator.org.za).`,
    ],
  },
  terms: {
    title: "Terms of sale",
    body: [
      `${BUSINESS.tradingName} is operated by ${BUSINESS.legalName} (registration number ${BUSINESS.registrationNumber}), a private company registered in South Africa. Director: ${BUSINESS.director}.`,
      `Physical address, including for service of legal documents: ${ADDRESS_ONE_LINE}. Email: ${BUSINESS.email}. Phone: ${BUSINESS.phone}. Website: blackstartcg.co.za / black-star-tcg.vercel.app.`,
      "Prices are in Rand. Shipping to a Pudo locker or PostNet branch is worked out from what you order and where it goes, and is shown and paid at checkout. An order is confirmed once payment is received.",
      `Payments are processed securely by ${BUSINESS.paymentGateway}. If a product sells out between checkout and payment, we'll refund that item in full.`,
      "Returns, refunds and cancellations follow our returns policy. Nothing in these terms limits your rights under the Consumer Protection Act or the ECT Act.",
      `Complaints: email ${BUSINESS.email} and we'll reply within 2 working days. If we can't resolve it, you can contact the Consumer Goods and Services Ombud (cgso.org.za).`,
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
