import assert from "node:assert/strict";
import test from "node:test";

import { addonSelectionSchema, quoteBooking } from "../lib/addon-selection";
import { activeAddonLinks, addonOption } from "../lib/addon-catalog";
import {
  addonCents,
  passengerCount,
  priceAddons,
  restoreSelection,
  serviceCents,
} from "../lib/booking-pricing";
import { bookingCapacity, sampleRental } from "../lib/categories";
import { Prisma } from "../lib/generated/prisma/client";

const counts = { adults: 2, children: 1, infants: 1 };
const rates = { priceAdultUsd: 22.4, priceChildUsd: 11, priceInfantUsd: 0 };
const passengers = passengerCount(counts);
// Master rows are global; products paste them via ProductAddon links (thin
// overrides: priceUsd null = master default, sortOrder = display order).
const masterPickup = {
  vehicleCapacity: null,
  id: "m-pickup",
  name: "Hotel pickup",
  description: null,
  priceUsd: new Prisma.Decimal("4.25"),
  pricing: "PER_PERSON",
  groupName: "Transport",
  selectMode: "MULTIPLE",
  isActive: true,
  sortOrder: 0,
  createdAt: new Date(0),
  updatedAt: new Date(0),
} as const;

const masterSeat = {
  ...masterPickup,
  id: "m-seat",
  name: "Baby seat",
  priceUsd: new Prisma.Decimal("5.10"),
  pricing: "PER_BOOKING",
} as const;

const pickup = {
  productId: "activity",
  masterId: "m-pickup",
  priceUsd: null,
  sortOrder: 0,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  master: masterPickup,
} as const;

const seat = {
  productId: "activity",
  masterId: "m-seat",
  priceUsd: null,
  sortOrder: 1,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  master: masterSeat,
} as const;
const options = [pickup, seat].map(addonOption);
const product = { category: "ACTIVITY" as const, addons: [pickup, seat] };
const chosen = [
  { addonId: "m-pickup", quantity: 2 },
  { addonId: "m-seat", quantity: 1 },
];

test("the server uses catalog prices and bills every guest including infants exactly once", () => {
  const parsed = addonSelectionSchema.parse(
    chosen.map((item) => ({ ...item, priceUsd: 0, pricing: "PER_BOOKING" })),
  );
  assert.deepEqual(parsed, chosen);
  const result = quoteBooking(product, rates, counts, parsed);
  assert.ok("rows" in result);
  assert.equal(passengers, 4);
  assert.equal(result.totalUsd, 94.9);
  assert.deepEqual(
    result.rows.map((row) => [
      row.name,
      row.groupName,
      row.quantity,
      row.unitPriceUsd,
    ]),
    [
      ["Hotel pickup", "Transport", 8, 4.25],
      ["Baby seat", "Transport", 1, 5.1],
    ],
  );
  assert.equal(addonCents(result.rows), 3910);
  const restored = restoreSelection(options, result.rows, passengers);
  assert.deepEqual(restored, { selection: chosen, changed: false });
  assert.deepEqual(
    quoteBooking(product, rates, counts, restored.selection),
    result,
  );
});

test("only the base price is per car, extras keep their own billing mode", () => {
  for (const category of [
    "AIRPORT_SERVICE",
    "TOUR_PACKAGE",
    "ACTIVITY",
  ] as const) {
    assert.equal(serviceCents(category, rates, counts), 5580);
  }
  const result = quoteBooking(
    { ...product, category: "CAR_RENTAL" },
    rates,
    counts,
    chosen,
  );
  assert.ok("rows" in result);
  assert.equal(result.totalUsd, 61.5);
  assert.equal(addonCents(result.rows), 3910);
});

test("no extras and explicit zero preserve the base total", () => {
  const base = { rows: [], totalUsd: 55.8 };
  assert.deepEqual(quoteBooking(product, rates, counts, []), base);
  assert.deepEqual(
    quoteBooking(product, rates, counts, [{ addonId: "m-pickup", quantity: 0 }]),
    base,
  );
});

test("quantities are unlimited: stepper values beyond any old cap price exactly", () => {
  const result = priceAddons(
    options,
    [{ addonId: "m-pickup", quantity: 40 }],
    passengers,
  );
  assert.ok("rows" in result);
  assert.equal(result.rows[0].quantity, 160); // 40 chosen × 4 guests, PER_PERSON
  assert.equal(result.cents, 68_000);
  assert.deepEqual(restoreSelection(options, result.rows, passengers), {
    selection: [{ addonId: "m-pickup", quantity: 40 }],
    changed: false,
  });
});

test("per-product price override beats the master default; drift is detected", () => {
  const overridden = { ...pickup, priceUsd: new Prisma.Decimal("6.00") };
  const opts = [overridden, seat].map(addonOption);
  assert.equal(opts[0].priceUsd, 6, "override wins over master default");
  const quote = priceAddons(opts, [{ addonId: "m-pickup", quantity: 1 }], passengers);
  assert.ok("rows" in quote);
  assert.equal(quote.rows[0].unitPriceUsd, 6);
  // A snapshot charged at the old default now drifts against the override.
  const snapshot = { ...quote.rows[0], unitPriceUsd: new Prisma.Decimal("4.25") };
  assert.equal(restoreSelection(opts, [snapshot], passengers).changed, true);
  // Clearing the override returns to the master price.
  assert.equal([pickup].map(addonOption)[0].priceUsd, 4.25);
});

test("only active product rows are eligible, and ids must be unique", () => {
  assert.equal(activeAddonLinks.where.master.isActive, true);
  for (const items of [
    [{ addonId: "other-product", quantity: 1 }],
    [chosen[0], chosen[0]],
  ]) {
    assert.ok("error" in quoteBooking(product, rates, counts, items));
  }
  assert.ok(
    "error" in quoteBooking({ ...product, addons: [] }, rates, counts, chosen),
  );
});

test("enforce whole-number quantities and request limits", () => {
  for (const quantity of [-1, -40, 2.5]) {
    const request = [{ addonId: "m-pickup", quantity }];
    assert.ok("error" in priceAddons(options, request, passengers));
  }
  for (const quantity of [-1, 1.5, 10_001, "2"]) {
    assert.equal(
      addonSelectionSchema.safeParse([{ addonId: "m-pickup", quantity }]).success,
      false,
    );
  }
  assert.equal(
    addonSelectionSchema.safeParse(Array(51).fill(chosen[0])).success,
    false,
  );
});

test("single-choice groups reject a second option and permit multiple units of one option", () => {
  const single = options.map((option) => ({
    ...option,
    selectMode: "SINGLE" as const,
  }));
  assert.ok("error" in priceAddons(single, chosen, passengers));
  assert.ok("rows" in priceAddons(single, [chosen[0]], passengers));
  assert.ok(
    "rows" in
      priceAddons(
        [single[0], { ...single[1], groupName: "Other" }],
        chosen,
        passengers,
      ),
  );
});

test("editing shows new rates and drops unavailable or incompatible options without changing old charges", () => {
  const quote = priceAddons(options, chosen, passengers);
  assert.ok("rows" in quote);
  const [line] = quote.rows;
  const revised = [{ ...options[0], priceUsd: 6 }];
  assert.deepEqual(restoreSelection(revised, [line], passengers), {
    changed: true,
    selection: [chosen[0]],
  });
  for (const stale of [
    { ...line, addonId: null },
    { ...line, quantity: 7 },
    { ...line, pricing: "PER_BOOKING" as const },
  ]) {
    assert.deepEqual(restoreSelection(options, [stale], passengers), {
      changed: true,
      selection: [],
    });
  }
  assert.equal(addonCents(quote.rows), 3910);
});

test("price in integer cents before multiplying and reject totals outside the storage range", () => {
  assert.equal(
    serviceCents(
      "TOUR_PACKAGE",
      { ...rates, priceAdultUsd: 0.29, priceChildUsd: 0.11 },
      counts,
    ),
    69,
  );
  assert.ok(
    "error" in
      quoteBooking(
        product,
        { ...rates, priceAdultUsd: 50_000_000 },
        counts,
        [],
      ),
  );
});

test("example rental capacity never applies to other cars or optional airport transfers", () => {
  assert.equal(
    bookingCapacity({ category: "CAR_RENTAL", slug: sampleRental.slug }),
    3,
  );
  assert.equal(
    bookingCapacity({ category: "CAR_RENTAL", slug: "another-car" }),
    undefined,
  );
  assert.equal(
    bookingCapacity({
      category: "AIRPORT_SERVICE",
      slug: "fast-track-arrival-dps",
    }),
    undefined,
  );
});

// ---------------------------------------------------------------------------
// Car-rental bookings: the rental base is snapshotted into priceAdultUsd so
// the CAR_RENTAL branch of serviceCents (one car, no passenger multiplier)
// recomputes exactly the stored total — the payment-route integrity guard.
// ---------------------------------------------------------------------------

const rentalBooking = {
  adults: 1,
  children: 0,
  infants: 0,
  priceAdultUsd: new Prisma.Decimal("63.00"), // $21/day × 3 days snapshot
  priceChildUsd: new Prisma.Decimal("0"),
  priceInfantUsd: new Prisma.Decimal("0"),
  totalUsd: new Prisma.Decimal("68.00"),
  addons: [
    {
      name: "Baby car seat",
      pricing: "PER_BOOKING" as const,
      unitPriceUsd: new Prisma.Decimal("5.00"),
      quantity: 1,
    },
  ],
};

test("rental snapshots recompute to the stored total for the payment guard", () => {
  const recomputed =
    serviceCents("CAR_RENTAL", rentalBooking, rentalBooking) +
    addonCents(rentalBooking.addons);
  assert.equal(recomputed, Math.round(Number(rentalBooking.totalUsd) * 100));
  // Headcount never multiplies the car price.
  assert.equal(
    serviceCents("CAR_RENTAL", rentalBooking, {
      adults: 4,
      children: 2,
      infants: 1,
    }),
    6300,
  );
});

test("editing rental add-ons keeps the per-car base and re-prices extras", () => {
  const carAddons = [
    {
      ...pickup,
      productId: "car",
      masterId: "m-seat",
      master: { ...masterSeat, name: "Baby car seat", priceUsd: new Prisma.Decimal("5.00") },
    },
  ];
  const quote = quoteBooking(
    { category: "CAR_RENTAL" as const, addons: carAddons },
    rentalBooking,
    rentalBooking,
    [{ addonId: "m-seat", quantity: 1 }],
  );
  assert.equal("totalUsd" in quote, true);
  if ("totalUsd" in quote) assert.equal(quote.totalUsd, 68);
});
