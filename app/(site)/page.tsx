import Link from "next/link";

import { CountryFilterTabs } from "@/components/site/country-filter-tabs";
import { SearchPanel } from "@/components/site/search-panel";
import { getAirportServiceProducts, getAirports } from "@/lib/catalog";
import { toProductCardDTO } from "@/lib/product-dto";

const CATEGORY_TABS = [
  { href: "/cari/airport-service", label: "Airport Service", active: true },
  { href: "/car-rental", label: "Car Rental", active: false },
  { href: "/tour-package", label: "Tour Package", active: false },
  { href: "/activity", label: "Activities", active: false },
];

const TRUST_BADGES = [
  { title: "Safe & Trusted", text: "Vetted local teams at every airport we serve." },
  { title: "Excellent Service", text: "Hands-on assistance from curb to gate." },
  { title: "Experienced", text: "Years of airport operations across Indonesia." },
  { title: "24/7 Support", text: "Real humans on WhatsApp, any time zone." },
];

const TESTIMONIALS = [
  {
    quote:
      "Landed during peak hour and were through immigration in minutes. Our agent was waiting at the gate with a name board — worth every cent.",
    name: "Sarah M.",
    trip: "Arrival in Bali",
  },
  {
    quote:
      "Booked the departure fast track with lounge the night before. The whole process was smooth and the lounge was a great place to unwind before a long flight.",
    name: "James L.",
    trip: "Departure from DPS",
  },
  {
    quote:
      "Traveling with two kids and an infant felt manageable for the first time. The team handled queues while we kept the little ones calm.",
    name: "Ayu & Daniel",
    trip: "Family holiday",
  },
];

const WHY_POINTS = [
  {
    title: "Instant Confirmation",
    text: "Your booking and voucher details are confirmed in real time — no waiting for callbacks.",
  },
  {
    title: "Service You Can Trust",
    text: "Licensed airport staff and transparent, all-inclusive pricing in USD.",
  },
  {
    title: "Practically Hassle-free",
    text: "Meet & greet, priority lanes and lounge access — we handle the airport, you enjoy the trip.",
  },
  {
    title: "Multi-channel Payment",
    text: "Credit card, bank transfer, e-wallet and QRIS through secure payment partners.",
  },
];

// All data reads are `use cache`-scoped, so this page prerenders fully static.
export default async function HomePage() {
  const [airports, products] = await Promise.all([
    getAirports(),
    getAirportServiceProducts(),
  ]);
  const cards = products.map(toProductCardDTO);

  return (
    <>
      {/* Hero */}
      <section className="bg-gradient-to-b from-sky-50 via-white to-white">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:px-6 sm:pt-16">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-bold tracking-tight text-zinc-950 sm:text-5xl">
              Bali VIP Fasttrack
            </h1>
            <p className="mt-3 text-lg font-medium text-sky-700">
              Skip the queues. Start your holiday sooner.
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-600 sm:text-base">
              Fast track immigration, meet &amp; greet, lounge access, airport
              transfers and eVOA assistance at Indonesia&rsquo;s busiest
              airports — booked online in minutes.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {CATEGORY_TABS.map((tab) =>
              tab.active ? (
                <span
                  key={tab.label}
                  className="rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  {tab.label}
                </span>
              ) : (
                <Link
                  key={tab.label}
                  href={tab.href}
                  className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-600 transition hover:border-sky-600 hover:text-sky-600"
                >
                  {tab.label}
                </Link>
              ),
            )}
          </div>

          <div className="mt-6">
            <SearchPanel airports={airports} />
          </div>
        </div>
      </section>

      {/* Airport services */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
              Airport Services
            </h2>
            <p className="mt-1 text-sm text-zinc-500">A smoother way to fly.</p>
          </div>
          <Link
            href="/cari/airport-service"
            className="shrink-0 text-sm font-semibold text-sky-600 hover:text-sky-700"
          >
            See All →
          </Link>
        </div>
        <div className="mt-6">
          <CountryFilterTabs products={cards} />
        </div>
      </section>

      {/* Activities teaser */}
      <section className="border-y border-zinc-100 bg-zinc-50">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
                Activities You&rsquo;ll Love
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                Tours, tickets and experiences — coming soon.
              </p>
            </div>
            <Link
              href="/activity"
              className="shrink-0 text-sm font-semibold text-sky-600 hover:text-sky-700"
            >
              See All →
            </Link>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-3">
            {["Car Rental", "Tour Packages", "Attraction Tickets"].map(
              (label) => (
                <Link
                  key={label}
                  href={
                    label === "Car Rental"
                      ? "/car-rental"
                      : label === "Tour Packages"
                        ? "/tour-package"
                        : "/activity"
                  }
                  className="flex h-32 flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-sky-300 hover:shadow-md"
                >
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 self-start">
                    Coming soon
                  </span>
                  <span className="text-lg font-semibold text-zinc-900">
                    {label}
                  </span>
                </Link>
              ),
            )}
          </div>
        </div>
      </section>

      {/* Trust + testimonials */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
            Your Trusted Partner for Every Journey
          </h2>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm shadow-sm">
            <span className="text-amber-500" aria-hidden>
              ★★★★★
            </span>
            <span className="font-semibold text-zinc-900">5.0</span>
            <span className="text-zinc-500">Google Reviews</span>
          </div>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_BADGES.map((badge) => (
            <div
              key={badge.title}
              className="rounded-xl border border-zinc-200 bg-white p-5 text-center"
            >
              <p className="font-semibold text-zinc-950">{badge.title}</p>
              <p className="mt-1.5 text-sm text-zinc-500">{badge.text}</p>
            </div>
          ))}
        </div>

        <h3 className="mt-14 text-center text-xl font-bold text-zinc-950">
          What Our Travelers Say
        </h3>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {TESTIMONIALS.map((testimonial) => (
            <figure
              key={testimonial.name}
              className="flex flex-col rounded-xl border border-zinc-200 bg-white p-6"
            >
              <span className="text-amber-500" aria-label="5 stars">
                ★★★★★
              </span>
              <blockquote className="mt-3 flex-1 text-sm leading-6 text-zinc-600">
                &ldquo;{testimonial.quote}&rdquo;
              </blockquote>
              <figcaption className="mt-4 text-sm">
                <span className="font-semibold text-zinc-900">
                  {testimonial.name}
                </span>
                <span className="block text-xs text-zinc-400">
                  {testimonial.trip}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Why book */}
      <section className="bg-zinc-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">
            Why Book With Bali VIP Fasttrack?
          </h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_POINTS.map((point) => (
              <div key={point.title}>
                <p className="font-semibold text-sky-400">{point.title}</p>
                <p className="mt-2 text-sm leading-6 text-zinc-300">
                  {point.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
