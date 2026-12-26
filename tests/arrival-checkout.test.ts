import assert from "node:assert/strict";
import test from "node:test";
import {
  arrivalAvailabilityError,
  arrivalFormValues,
  arrivalPaymentError,
  arrivals,
  arrivalSnapshot,
  bookedArrival,
  hasAirportTransfer,
  transferGroup,
} from "../lib/arrival-services";
import {
  minimumVehicles,
  passengerError,
  priceAddons,
  restoreSelection,
  serviceCents,
  type AddonOption,
} from "../lib/booking-pricing";
import { buildCheckoutSummary } from "../lib/checkout";

const [vip, easy] = arrivals;
const product = {
  slug: vip.slug,
  serviceType: vip.serviceType,
  category: "AIRPORT_SERVICE" as const,
  isActive: true,
  airport: { code: "DPS", name: "Ngurah Rai" },
  minAdvanceHours: 3,
  locationLabel: "Bali",
  carProfile: null,
  priceAdultUsd: 45,
  priceChildUsd: 30,
  priceInfantUsd: 0,
};

test("allow active Express and hide Easy with unpublished prices", () => {
  assert.equal(arrivalAvailabilityError(product), null);
  const regular = {
    ...product,
    slug: easy.slug,
    serviceType: easy.serviceType,
  };
  assert.match(
    arrivalAvailabilityError({ ...regular, priceAdultUsd: 0 })!,
    /rates/,
  );
  assert.equal(arrivalAvailabilityError(regular), null);
});

for (const [name, changes] of Object.entries({
  inactive: { isActive: false },
  empty: { priceAdultUsd: null },
  negative: { priceAdultUsd: -1 },
  infinite: { priceAdultUsd: Infinity },
  invalidChild: { priceChildUsd: NaN },
  invalidInfant: { priceInfantUsd: -1 },
  airport: { airport: { code: "CGK" } },
  missingAirport: { airport: null },
  wrongLane: { serviceType: "MEET_GREET" },
  category: { category: "ACTIVITY" },
}))
  test("reject invalid Arrival catalog row: " + name, () => {
    assert.ok(arrivalAvailabilityError({ ...product, ...changes }));
  });

test("a retired or reassigned slug cannot open a new session for an old Arrival", () => {
  assert.ok(
    arrivalAvailabilityError({ ...product, slug: "other-service" }, vip.slug),
  );
  assert.equal(
    arrivalAvailabilityError({ ...product, slug: "fast-track-departure-dps" }),
    null,
  );
});

const form = {
  includesSignboard: true,
  signboardName: null,
  passengers: [
    { type: "CHILD", fullName: "Child" },
    { type: "ADULT", fullName: "Lead Guest" },
    { type: "ADULT", fullName: "Guest Two" },
  ],
  transfer: false,
  locationAddress: "Ignored",
  flightNumber: "AB123",
  phone: "8123456789",
  notes: "  Assistance  ",
};

test("VIP sign defaults to the first adult, not a child or booker", () => {
  assert.deepEqual(arrivalFormValues(form).data, {
    signboardName: "Lead Guest",
    locationAddress: null,
    specialRequests: "Assistance",
  });
  assert.equal(
    arrivalFormValues({ ...form, signboardName: "   " }).data?.signboardName,
    "Lead Guest",
  );
});
test("VIP custom sign and paid transfer are trimmed and saved", () => {
  assert.deepEqual(
    arrivalFormValues({
      ...form,
      signboardName: "  Family A ",
      transfer: true,
      locationAddress: " Test hotel ",
    }).data,
    {
      signboardName: "Family A",
      locationAddress: "Test hotel",
      specialRequests: "Assistance",
    },
  );
});
test("Easy ignores submitted sign, stale address and blank request", () => {
  assert.deepEqual(
    arrivalFormValues({
      ...form,
      includesSignboard: false,
      signboardName: "Unexpected",
      notes: "   ",
    }).data,
    { signboardName: null, locationAddress: null, specialRequests: null },
  );
});
for (const [name, changes] of Object.entries({
  missingDestination: { transfer: true, locationAddress: undefined },
  blankDestination: { transfer: true, locationAddress: "    " },
  noAdult: { passengers: [] },
  longSign: { signboardName: "x".repeat(121) },
  multiline: { signboardName: "A\nB" },
  malformedSign: { signboardName: 42 },
  phone: { phone: "-----" },
  shortPhone: { phone: "12345" },
  missingFlight: { flightNumber: null },
  flight: { flightNumber: "AB-12!" },
  longFlight: { flightNumber: "X".repeat(13) },
}))
  test("reject invalid Arrival details: " + name, () =>
    assert.ok(arrivalFormValues({ ...form, ...changes }).error),
  );

for (const [adults, children, infants, total] of [
  [1, 0, 0, 45],
  [2, 1, 0, 120],
  [1, 0, 1, 45],
  [2, 1, 1, 120],
]) {
  test(`Express subtotal for ${adults} adults, ${children} children, ${infants} infants`, () => {
    const counts = { adults, children, infants };
    assert.equal(passengerError(counts), null);
    assert.equal(serviceCents("AIRPORT_SERVICE", product, counts), total * 100);
  });
}
test("invalid passenger counts cannot reach checkout", () => {
  for (const [adults, children, infants] of [
    [0, 1, 0],
    [1, 0, 2],
    [1, 1.5, 0],
    [1, -1, 0],
    [51, 0, 0],
    [1, 0, NaN],
  ])
    assert.ok(passengerError({ adults, children, infants }));
});

const transfer: AddonOption = {
  id: "z1",
  groupName: transferGroup,
  vehicleCapacity: 3,
  name: "Zone 1",
  pricing: "PER_BOOKING",
  priceUsd: 13.5,
  selectMode: "SINGLE",
  description: null,
};
test("vehicle quantity rounds up at each capacity boundary", () => {
  for (const [pax, vehicles] of [
    [1, 1],
    [3, 1],
    [4, 2],
    [6, 2],
    [7, 3],
    [9, 3],
    [10, 4],
  ])
    assert.equal(minimumVehicles(pax, 3), vehicles);
  for (const capacity of [null, -1, 0, 2.5, Infinity]) {
    assert.equal(minimumVehicles(4, capacity), null);
    assert.ok(
      "error" in
        priceAddons(
          [{ ...transfer, vehicleCapacity: capacity }],
          [{ addonId: "z1", quantity: 2 }],
          4,
        ),
    );
  }
});
test("transfer cannot charge multiple destination zones or per-person units", () => {
  const selection = [{ addonId: "z1", quantity: 1 }];
  assert.ok(
    "error" in
      priceAddons(
        [transfer, { ...transfer, id: "z2" }],
        [...selection, { addonId: "z2", quantity: 1 }],
        3,
      ),
  );
  assert.ok(
    "error" in
      priceAddons([{ ...transfer, pricing: "PER_PERSON" }], selection, 3),
  );
});
test("returning to add-ons preserves quantity and dropping transfer removes address requirement", () => {
  const chosen = [{ addonId: "z1", quantity: 2 }];
  const quote = priceAddons([transfer], chosen, 4);
  assert.ok("rows" in quote);
  assert.ok(hasAirportTransfer(quote.rows));
  assert.deepEqual(restoreSelection([transfer], quote.rows, 4), {
    selection: chosen,
    changed: false,
  });
  assert.equal(hasAirportTransfer([{ groupName: "Visa Service" }]), false);
  assert.equal(hasAirportTransfer([]), false);
});

const now = Date.UTC(2028, 1, 29, 13, 5);
const booking = {
  product,
  arrivalSnapshot: arrivalSnapshot(vip),
  serviceDate: new Date(now + 3 * 3600000),
  addons: [
    {
      groupName: transferGroup,
      name: "Zone 1",
      quantity: 2,
      pricing: "PER_BOOKING" as const,
      unitPriceUsd: 13.5,
    },
  ],
  locationAddress: "Test hotel",
  airline: "Test",
  flightNumber: "AB123",
  adults: 4,
  children: 0,
  infants: 0,
  productName: vip.name,
  priceAdultUsd: 45,
  priceChildUsd: 30,
  priceInfantUsd: 0,
  totalUsd: 207,
  rentalStart: null,
  rentalEnd: null,
  rentalDays: null,
  rentalPackageName: null,
  rentalDriverOption: null,
};
test("payment checks exact WITA boundary again and requires the saved address", () => {
  assert.equal(arrivalPaymentError(booking, now), null);
  assert.match(arrivalPaymentError(booking, now + 1)!, /deadline/);
  assert.match(
    arrivalPaymentError({ ...booking, locationAddress: " " }, now)!,
    /destination/,
  );
  assert.equal(
    arrivalPaymentError({ ...booking, addons: [], locationAddress: null }, now),
    null,
  );
});
test("a product disabled or unpublished after checkout cannot start payment", () => {
  for (const changes of [
    { isActive: false },
    { priceAdultUsd: 0 },
    { serviceType: "MEET_GREET" },
  ])
    assert.ok(
      arrivalPaymentError(
        { ...booking, product: { ...product, ...changes } },
        now,
      ),
    );
});
test("Arrival guards are no-ops for Departure, Lounge, Tour, Activity and Rental", () => {
  for (const slug of [
    "fast-track-departure-dps",
    "tujuwan-lounge-dps",
    "ubud-day-tour",
    "some-activity",
    "car-rental-bali-avanza-class",
  ]) {
    const other = {
      ...booking,
      product: { ...product, slug },
      arrivalSnapshot: null,
      // Conditions an Arrival would reject: past date and no transfer address.
      serviceDate: new Date(now - 3600000),
      locationAddress: null,
    };
    assert.equal(arrivalPaymentError(other, now), null, slug);
    assert.equal(arrivalAvailabilityError(other.product), null, slug);
    assert.equal(bookedArrival(other), undefined, slug);
  }
});

test("checkout summary preserves historical base price, flight and WITA after a rate change", () => {
  const changed = { ...booking, product: { ...product, priceAdultUsd: 99 } };
  for (const step of [1, 2, 3, 4] as const) {
    const summary = buildCheckoutSummary(changed, step);
    assert.equal(summary.subtotalCents, 18000);
    assert.equal(summary.flight, "Test AB123");
    assert.match(summary.dateTime, /1 Mar 2028 · 00:05 WITA/);
  }
});
test("invalid instructions cannot accidentally turn Easy into VIP", () => {
  for (const row of [
    { slug: "bad" },
    { immigrationLane: "VIP" },
    { includesSignboard: true },
    { steps: [] },
  ]) {
    const saved = { ...arrivalSnapshot(easy), ...row };
    assert.equal(
      bookedArrival({ arrivalSnapshot: saved, product: { slug: easy.slug } }),
      easy,
    );
  }
});
