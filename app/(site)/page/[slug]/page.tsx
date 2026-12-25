import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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
    intro: "Bali VIP Fasttrack helps travelers navigate Ngurah Rai International Airport (DPS).",
    sections: [
      { heading: "Arrival and departure", body: "Choose Fast Track for VIP immigration or Meet & Greet for personal guidance through the regular counters. Both use regular airline check-in on departure." },
      { heading: "International lounges", body: "Request Concordia or Tujuwan access on its own, or choose Meet & Greet with a designated lounge on departure." },
    ],
  },
  faq: {
    title: "Frequently Asked Questions",
    intro: "Planning your visit to Bali airport",
    sections: [
      { heading: "How do I book?", body: "Select your service, flight date and passengers. Enter your details, review the total and pay securely via Xendit. Keep your booking code to check the status in My Booking." },
      { heading: "Where do I meet my assistant?", body: "Meet at the end of the aerobridge on arrival or the designated departure pick-up zone. Fast Track arrivals may also meet in the arrivals hall. Contact us immediately if you cannot find your assistant." },
      { heading: "Is lounge access included with Fast Track?", body: "No. Choose Meet & Greet with Lounge for regular immigration and lounge access, or request a separate international lounge booking." },
      { heading: "Can I cancel?", body: "Standalone lounge bookings cannot be cancelled or refunded. Arrival no-shows are non-refundable. Confirm other conditions with reservations before booking." },
    ],
  },
  "privacy-policy": {
    title: "Privacy Policy",
    intro:
      "This is a template privacy policy. Have it reviewed by counsel before production use.",
    sections: [
      {
        heading: "What we collect",
        body: "To deliver airport services we collect: passenger names, passport numbers (optional, only where required for the service), flight details, and contact information (name, email, phone). Payment data is processed by Xendit — card numbers never touch our servers.",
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
        body: "You may request access, correction or deletion of your personal data by contacting us by email. Requests are handled within 30 days.",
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
        body: "Standalone lounge bookings cannot be cancelled or refunded. Arrival no-shows are non-refundable. For other bookings, cancellations made more than 48 hours before the service are refunded in full. Between 48 and 24 hours, 50% is refunded. Within 24 hours or in case of no-show, no refund applies — unless we cannot deliver the service, in which case you receive a full refund.",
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
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Card className="py-0">
        <article>
          <CardHeader className="border-b py-8">
            <CardTitle className="text-2xl font-bold tracking-tight sm:text-3xl">
              {page.title}
            </CardTitle>
            <CardDescription className="text-sm leading-7">
              {page.intro}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-8 py-8">
            {page.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-base font-semibold tracking-tight">
                  {section.heading}
                </h2>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">
                  {section.body}
                </p>
              </section>
            ))}
          </CardContent>
        </article>
      </Card>
    </div>
  );
}
