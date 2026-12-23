import type { Metadata } from "next";
import { notFound } from "next/navigation";

interface Props {
  params: Promise<{ slug: string }>;
}

// Original placeholder copy — replace with reviewed legal/marketing text
// before going live.
const PAGES: Record<
  string,
  { title: string; intro: string; sections: { heading: string; body: string }[] }
> = {
  "about-us": {
    title: "About Us",
    intro:
      "Bali VIP Fasttrack is an airport concierge service helping travelers skip the queues and start their holiday sooner.",
    sections: [
      {
        heading: "What we do",
        body: "We provide fast track immigration assistance, meet & greet services, airport lounge access, transfers and visa-on-arrival (eVOA) help at major airports in Indonesia — with plans to expand across Southeast Asia. Every booking is handled by experienced local agents who know their terminals inside out.",
      },
      {
        heading: "Why travelers choose us",
        body: "Transparent USD pricing, instant booking confirmation, and a real 24/7 human on WhatsApp — not a chatbot. Families, couples and business travelers use us to turn the most stressful part of a trip (the airport) into the easiest.",
      },
      {
        heading: "Our promise",
        body: "If we cannot deliver the service you booked, we refund it in full. Our agents arrive before you do, and they stay with you until you are through.",
      },
    ],
  },
  faq: {
    title: "Frequently Asked Questions",
    intro: "Everything you need to know before booking.",
    sections: [
      {
        heading: "How far in advance should I book?",
        body: "Each service lists its own minimum advance time (usually 36 hours). This gives our operations team enough time to arrange agents and lounge slots. Last-minute requests can sometimes be accommodated — message us on WhatsApp and we will do our best.",
      },
      {
        heading: "What payment methods do you accept?",
        body: "We accept major credit and debit cards (Visa, Mastercard), bank transfer, e-wallets and QRIS through our payment partner Midtrans. PayPal support is coming soon. Prices are displayed in USD; card settlements may appear in IDR at the prevailing rate.",
      },
      {
        heading: "When do I receive my voucher?",
        body: "Right after your payment settles, your booking moves to 'Payment Paid'. Our team confirms it (usually within 2 hours, 24/7) and issues your voucher, which appears on the My Booking page. Show the voucher on your phone or printed to your agent at the meeting point.",
      },
      {
        heading: "Where does the agent meet me?",
        body: "For arrivals: at the gate/immigration area, holding a name board. For departures: at the terminal entrance or a point agreed on WhatsApp after booking. Exact meeting instructions are included with your confirmed voucher.",
      },
      {
        heading: "Can I cancel or reschedule?",
        body: "Rescheduling is free up to 24 hours before the service, subject to availability. Cancellations follow the terms shown at checkout. Contact us via WhatsApp with your booking code and we will help.",
      },
      {
        heading: "Do children and infants need a booking?",
        body: "Yes — every traveler counts. Children (2–14) and infants (under 2) have their own prices listed on each service, and infants must be accompanied by an adult.",
      },
    ],
  },
  "privacy-policy": {
    title: "Privacy Policy",
    intro:
      "This is a template privacy policy. Have it reviewed by counsel before production use.",
    sections: [
      {
        heading: "What we collect",
        body: "To deliver airport services we collect: passenger names, passport numbers (optional, only where required for the service), flight details, and contact information (name, email, phone/WhatsApp). Payment data is processed by our payment providers (Midtrans; PayPal in the future) — card numbers never touch our servers.",
      },
      {
        heading: "How we use it",
        body: "Your data is used solely to arrange and deliver the booked service, communicate with you about it, and meet legal/airport authority obligations. We do not sell personal data.",
      },
      {
        heading: "How long we keep it",
        body: "Booking records are retained for the period required by applicable tax and consumer law, then deleted or anonymized.",
      },
      {
        heading: "Your rights",
        body: "You may request access, correction or deletion of your personal data by contacting us via WhatsApp or email. Requests are handled within 30 days.",
      },
    ],
  },
  "term-and-conditions": {
    title: "Terms & Conditions",
    intro:
      "These are template terms. Have them reviewed by counsel before production use.",
    sections: [
      {
        heading: "Bookings & payment",
        body: "A booking is created when you submit the booking form and is confirmed once payment settles and our operations team validates availability. All prices are in USD and include the services listed under 'Included' on the product page.",
      },
      {
        heading: "Service delivery",
        body: "Services are delivered at the airport, date and time stated in your booking. You must provide accurate flight information; if your flight changes, notify us as early as possible so we can re-arrange the service.",
      },
      {
        heading: "Cancellations & refunds",
        body: "Cancellations made more than 48 hours before the service are refunded in full. Between 48 and 24 hours, 50% is refunded. Within 24 hours or in case of no-show, no refund applies — unless we cannot deliver the service, in which case you receive a full refund.",
      },
      {
        heading: "Liability",
        body: "We assist with airport procedures but cannot guarantee decisions by immigration, customs, airlines or airport authorities (e.g. denied entry, flight cancellations). Our maximum liability is limited to the amount paid for the affected booking.",
      },
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = PAGES[slug];
  return { title: page ? page.title : "Page not found" };
}

export default async function StaticPage({ params }: Props) {
  const { slug } = await params;
  const page = PAGES[slug];
  if (!page) notFound();

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-zinc-950">
        {page.title}
      </h1>
      <p className="mt-3 text-base leading-7 text-zinc-500">{page.intro}</p>
      <div className="mt-8 space-y-8">
        {page.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-lg font-bold text-zinc-950">
              {section.heading}
            </h2>
            <p className="mt-2 text-sm leading-7 text-zinc-600">
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </article>
  );
}
