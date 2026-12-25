import assert from "node:assert/strict";
import test from "node:test";

import {
  airportLabel,
  baliDateParts,
  bookingPath,
  buildCheckoutSummary,
  checkoutStep,
  paymentDeadlineAt,
  paymentWindowExpired,
  paymentsPath,
  PAYMENT_WINDOW_MS,
  type SummaryBooking,
} from "../lib/checkout";
import { Prisma } from "../lib/generated/prisma/client";

function booking(overrides: Partial<SummaryBooking> = {}): SummaryBooking {
  return {
    adults: 2,
    children: 1,
    infants: 1,
    priceAdultUsd: 45,
    priceChildUsd: 30,
    priceInfantUsd: 0,
    productName: "Fast Track Arrival",
    serviceDate: new Date("2026-12-28T02:30:00Z"), // 10:30 WITA
    totalUsd: new Prisma.Decimal("140.00"),
    airline: "GA",
    flightNumber: "GA123",
    rentalStart: null,
    rentalEnd: null,
    rentalDays: null,
    rentalPackageName: null,
    rentalDriverOption: null,
    addons: [],
    product: {
      category: "AIRPORT_SERVICE",
      locationLabel: "Ngurah Rai International Airport",
      airport: { code: "DPS", name: "Ngurah Rai" },
      carProfile: null,
    },
    ...overrides,
  };
}

// --- wizard step resolution ------------------------------------------------

test("checkoutStep: PENDING with add-ons and no markers starts at step 1", () => {
  assert.equal(
    checkoutStep({
      status: "PENDING",
      addonsCompletedAt: null,
      detailsCompletedAt: null,
      hasAddons: true,
    }),
    1,
  );
});

test("checkoutStep: products without add-ons skip step 1", () => {
  assert.equal(
    checkoutStep({
      status: "PENDING",
      addonsCompletedAt: null,
      detailsCompletedAt: null,
      hasAddons: false,
    }),
    2,
  );
});

test("checkoutStep: add-ons saved but details missing → Booking Form", () => {
  assert.equal(
    checkoutStep({
      status: "PENDING",
      addonsCompletedAt: new Date(0),
      detailsCompletedAt: null,
      hasAddons: true,
    }),
    2,
  );
});

test("checkoutStep: details saved → Payment step 3", () => {
  assert.equal(
    checkoutStep({
      status: "PENDING",
      addonsCompletedAt: new Date(0),
      detailsCompletedAt: new Date(0),
      hasAddons: true,
    }),
    3,
  );
  // Saved details alone are enough, even without the add-ons marker.
  assert.equal(
    checkoutStep({
      status: "PENDING",
      addonsCompletedAt: null,
      detailsCompletedAt: new Date(0),
      hasAddons: true,
    }),
    3,
  );
});

test("checkoutStep: every non-PENDING status is the Result step 4", () => {
  for (const status of [
    "PAYMENT_PAID",
    "CONFIRMED",
    "COMPLETED",
    "CANCELLED",
  ]) {
    assert.equal(
      checkoutStep({
        status,
        addonsCompletedAt: null,
        detailsCompletedAt: null,
        hasAddons: true,
      }),
      4,
      status,
    );
  }
});

// --- checkout URLs ----------------------------------------------------------

test("bookingPath / paymentsPath build the checkout URLs", () => {
  assert.equal(bookingPath("BVF-97S5WH2R"), "/booking/BVF-97S5WH2R");
  assert.equal(
    paymentsPath("BVF-97S5WH2R"),
    "/booking/BVF-97S5WH2R/payments",
  );
});

test("checkout paths percent-encode the code", () => {
  assert.equal(bookingPath("a b/c"), "/booking/a%20b%2Fc");
  assert.equal(paymentsPath("a b/c"), "/booking/a%20b%2Fc/payments");
});

// --- date helpers ------------------------------------------------------------

test("baliDateParts shifts UTC to WITA (UTC+8), crossing midnight", () => {
  assert.deepEqual(baliDateParts(new Date("2026-12-28T02:30:00Z")), {
    date: "2026-12-28",
    time: "10:30",
  });
  assert.deepEqual(baliDateParts(new Date("2026-12-27T17:00:00Z")), {
    date: "2026-12-28",
    time: "01:00",
  });
});

test("airportLabel prefers the airport, falls back to locationLabel", () => {
  assert.equal(
    airportLabel({
      product: {
        locationLabel: "Any hotel",
        airport: { code: "DPS", name: "Ngurah Rai" },
      },
    }),
    "DPS — Ngurah Rai",
  );
  assert.equal(
    airportLabel({ product: { locationLabel: "Any hotel", airport: null } }),
    "Any hotel",
  );
});

// --- summary ------------------------------------------------------------------

test("summary (airport, step 2+): labels, flight, subtotal = total − add-ons", () => {
  const addons = [
    {
      name: "Lounge",
      pricing: "PER_BOOKING" as const,
      unitPriceUsd: new Prisma.Decimal("20.00"),
      quantity: 1,
    },
    {
      name: "Meet & greet",
      pricing: "PER_PERSON" as const,
      unitPriceUsd: new Prisma.Decimal("5.00"),
      quantity: 4,
    },
  ];
  const summary = buildCheckoutSummary(
    booking({ totalUsd: new Prisma.Decimal("160.00"), addons }),
    2,
  );
  assert.equal(summary.productName, "Fast Track Arrival");
  assert.equal(summary.location, "DPS — Ngurah Rai");
  assert.equal(summary.dateTime, "Monday, 28 Dec 2026 · 10:30");
  assert.equal(summary.passengers, "Adult: 2 · Child: 1 · Infant: 1");
  assert.equal(summary.passengerCount, 4);
  assert.equal(summary.flight, "GA GA123");
  // 160.00 total − (20.00 + 4×5.00) add-ons = 120.00 base
  assert.equal(summary.subtotalCents, 12000);
});

test("summary step 1 quotes the base service price only", () => {
  // 2×45 + 1×30 + 1×0 = 120.00, regardless of stored total / add-on rows.
  const summary = buildCheckoutSummary(
    booking({ totalUsd: new Prisma.Decimal("999.00") }),
    1,
  );
  assert.equal(summary.subtotalCents, 12000);
});

test("summary without flight details has no flight line", () => {
  const summary = buildCheckoutSummary(
    booking({ airline: null, flightNumber: null }),
    2,
  );
  assert.equal(summary.flight, null);
});

test("summary (rental): area location, period, package line, stored base", () => {
  const summary = buildCheckoutSummary(
    booking({
      // The fully-computed rental base lives in priceAdultUsd/totalUsd.
      priceAdultUsd: new Prisma.Decimal("180.00"),
      totalUsd: new Prisma.Decimal("180.00"),
      rentalStart: new Date("2026-12-28T02:30:00Z"),
      rentalEnd: new Date("2026-12-30T05:00:00Z"), // 13:00 WITA
      rentalDays: 3,
      rentalPackageName: "Full day 12h",
      rentalDriverOption: "WITH_DRIVER",
      product: {
        category: "CAR_RENTAL",
        locationLabel: "Bali",
        airport: null,
        carProfile: { area: "Denpasar" },
      },
    }),
    3,
  );
  assert.equal(summary.location, "Denpasar");
  assert.equal(
    summary.dateTime,
    "Monday, 28 Dec 2026 · 10:30 → Wednesday, 30 Dec 2026 · 13:00",
  );
  assert.equal(summary.passengers, "Full day 12h · 3 day(s) · With Driver");
  assert.equal(summary.subtotalCents, 18000);
});

test("summary (rental): SELF_DRIVE and package fallbacks", () => {
  const summary = buildCheckoutSummary(
    booking({
      rentalStart: new Date("2026-12-28T02:30:00Z"),
      rentalEnd: new Date("2026-12-30T05:00:00Z"),
      rentalDriverOption: "SELF_DRIVE",
      product: {
        category: "CAR_RENTAL",
        locationLabel: "Bali",
        airport: null,
        carProfile: null, // falls back to the product location
      },
    }),
    3,
  );
  assert.equal(summary.location, "Bali");
  assert.equal(summary.passengers, "Package · 1 day(s) · Self-drive");
});

test("summary (rental, step 1): a car is one car — no passenger multiplier", () => {
  const summary = buildCheckoutSummary(
    booking({
      adults: 2,
      children: 2,
      infants: 0,
      priceAdultUsd: new Prisma.Decimal("180.00"),
      rentalStart: new Date("2026-12-28T02:30:00Z"),
      rentalEnd: new Date("2026-12-30T05:00:00Z"),
      product: {
        category: "CAR_RENTAL",
        locationLabel: "Bali",
        airport: null,
        carProfile: { area: "Denpasar" },
      },
    }),
    1,
  );
  // serviceCents(CAR_RENTAL) = the stored rental base, once — never × pax.
  assert.equal(summary.subtotalCents, 18000);
});

test("summary (CAR_RENTAL without a rental period) shows the one-car line", () => {
  const summary = buildCheckoutSummary(
    booking({
      adults: 1,
      children: 0,
      infants: 0,
      product: {
        category: "CAR_RENTAL",
        locationLabel: "Bali",
        airport: null,
        carProfile: { area: "Denpasar" },
      },
    }),
    3,
  );
  assert.equal(summary.passengers, "1 car · Adult: 1 · Child: 0 · Infant: 0");
});

// --- payment time window (5 minutes) ---------------------------------------

test("payment window is 5 minutes from details completion", () => {
  assert.equal(PAYMENT_WINDOW_MS, 5 * 60 * 1000);
  const details = new Date("2026-12-25T00:00:00Z");
  const deadline = paymentDeadlineAt(details);
  assert.equal(deadline?.toISOString(), "2026-12-25T00:05:00.000Z");
  assert.equal(paymentDeadlineAt(null), null);
});

test("paymentWindowExpired: open before the deadline, closed at/after it", () => {
  const details = new Date("2026-12-25T00:00:00Z");
  assert.equal(
    paymentWindowExpired(details, new Date("2026-12-25T00:04:59Z")),
    false,
  );
  assert.equal(
    paymentWindowExpired(details, new Date("2026-12-25T00:05:00Z")),
    true,
  );
  assert.equal(
    paymentWindowExpired(details, new Date("2026-12-25T00:09:00Z")),
    true,
  );
  // No details completed yet → no window to expire.
  assert.equal(paymentWindowExpired(null, new Date()), false);
});
