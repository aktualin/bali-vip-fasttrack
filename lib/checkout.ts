/**
 * Pure checkout-wizard logic — no `server-only`, no DB, no `process.env`, so
 * both checkout pages share it and the unit tests (tests/checkout-steps.test.ts)
 * cover it directly.
 *
 * tondest wizard: Additional Service → Booking Form → Payment → Result.
 * Steps 1, 2 and 4 render at /booking/[code]; step 3 (Choose Payment Method)
 * has its own URL, /booking/[code]/payments — the parent page redirects there
 * while the booking is payable, and the payments page redirects back for
 * every other state (form incomplete, paid, cancelled).
 */

import { arrivalFor } from "./arrival-services";
import type { Category } from "./generated/prisma/enums";
import {
  addonCents,
  passengerCount,
  serviceCents,
  usdCents,
  type AddonCharge,
  type PassengerCounts,
  type Rates,
} from "./booking-pricing";

export type CheckoutStep = 1 | 2 | 3 | 4;

export interface CheckoutSummary {
  productName: string;
  location: string;
  dateTime: string;
  passengers: string;
  passengerCount: number;
  flight: string | null;
  subtotalCents: number;
}

/**
 * Which wizard step a booking is on. Products without add-ons skip step 1;
 * any non-PENDING status is the Result step (paid, confirmed, cancelled —
 * the page renders the matching outcome).
 */
export function checkoutStep(booking: {
  status: string;
  addonsCompletedAt: Date | null;
  detailsCompletedAt: Date | null;
  hasAddons: boolean;
}): CheckoutStep {
  if (booking.status !== "PENDING") return 4;
  if (
    booking.hasAddons &&
    !booking.addonsCompletedAt &&
    !booking.detailsCompletedAt
  )
    return 1;
  if (!booking.detailsCompletedAt) return 2;
  return 3;
}

export function bookingPath(code: string): string {
  return "/booking/" + encodeURIComponent(code);
}

// --- Payment time limit -----------------------------------------------------
// The guest has PAYMENT_WINDOW_MS to pay once the booking form is completed
// (i.e. once the Payment step is reached). Xendit's own session `expires_at`
// cannot be shorter than 10 minutes, so the 5-minute limit is enforced HERE:
// the API refuses payment past the deadline and the live gateway session is
// cancelled, and the page shows a countdown to it.
export const PAYMENT_WINDOW_MS = 5 * 60 * 1000;

export function paymentDeadlineAt(
  detailsCompletedAt: Date | null,
): Date | null {
  return detailsCompletedAt
    ? new Date(detailsCompletedAt.getTime() + PAYMENT_WINDOW_MS)
    : null;
}

export function paymentWindowExpired(
  detailsCompletedAt: Date | null,
  now: Date,
): boolean {
  const deadline = paymentDeadlineAt(detailsCompletedAt);
  return deadline !== null && now.getTime() >= deadline.getTime();
}

/** Checkout step 3 (Choose Payment Method) lives at its own URL. */
export function paymentsPath(code: string): string {
  return bookingPath(code) + "/payments";
}

/** Bali-local (WITA, UTC+8) parts of the service date, for form inputs. */
export function baliDateParts(date: Date): { date: string; time: string } {
  const shifted = new Date(date.getTime() + 8 * 3600000).toISOString();
  return { date: shifted.slice(0, 10), time: shifted.slice(11, 16) };
}

export function airportLabel(booking: {
  product: {
    locationLabel: string;
    airport: { code: string; name: string } | null;
  };
}): string {
  const { airport, locationLabel } = booking.product;
  return airport ? `${airport.code} — ${airport.name}` : locationLabel;
}

/** Structural view of the booking row the summary is built from. */
export interface SummaryBooking extends PassengerCounts, Rates {
  productName: string;
  arrivalSnapshot?: unknown;
  serviceDate: Date;
  totalUsd: number | { toString(): string };
  airline: string | null;
  flightNumber: string | null;
  rentalStart: Date | null;
  rentalEnd: Date | null;
  rentalDays: number | null;
  rentalPackageName: string | null;
  rentalDriverOption: string | null;
  addons: AddonCharge[];
  product: {
    slug?: string;
    category: Category;
    locationLabel: string;
    airport: { code: string; name: string } | null;
    carProfile: { area: string } | null;
  };
}

function witaDay(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    timeZone: "Asia/Makassar",
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Sidebar "Service Details" content. Step 1 quotes the base service price
 * only (add-ons are being chosen); later steps show the stored total minus
 * the add-on snapshots, so Sub Total + Additional Details always add up to
 * the server-computed total.
 */
export function buildCheckoutSummary(
  booking: SummaryBooking,
  step: CheckoutStep,
): CheckoutSummary {
  const rental = booking.rentalStart !== null;
  const category = booking.product.category;
  const parts = baliDateParts(booking.serviceDate);
  const day = witaDay(booking.serviceDate);
  const rentalEndDay = booking.rentalEnd ? witaDay(booking.rentalEnd) : "";
  const rentalEndParts = booking.rentalEnd
    ? baliDateParts(booking.rentalEnd)
    : null;
  return {
    productName: booking.productName,
    location: rental
      ? (booking.product.carProfile?.area ?? booking.product.locationLabel)
      : airportLabel(booking),
    dateTime: rental
      ? `${day} · ${parts.time} → ${rentalEndDay} · ${rentalEndParts?.time}`
      : `${day} · ${parts.time}${booking.arrivalSnapshot || arrivalFor(booking.product.slug ?? "") ? " WITA" : ""}`,
    passengers: rental
      ? `${booking.rentalPackageName ?? "Package"} · ${booking.rentalDays ?? 1} day(s) · ${
          booking.rentalDriverOption === "SELF_DRIVE" ? "Self-drive" : "With Driver"
        }`
      : `${category === "CAR_RENTAL" ? "1 car · " : ""}Adult: ${booking.adults} · Child: ${booking.children} · Infant: ${booking.infants}`,
    passengerCount: passengerCount(booking),
    flight: booking.flightNumber
      ? [booking.airline, booking.flightNumber].filter(Boolean).join(" ")
      : null,
    subtotalCents:
      step === 1
        ? serviceCents(category, booking, booking)
        : usdCents(booking.totalUsd) - addonCents(booking.addons),
  };
}
