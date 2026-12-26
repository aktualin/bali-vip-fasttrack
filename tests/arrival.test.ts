import assert from "node:assert/strict";
import test from "node:test";
import {
  arrivalFor,
  arrivals,
  arrivalSnapshot,
  bookedArrival,
  parseBaliTime,
  productContent,
  transferGroup,
  withinBookingWindow,
} from "../lib/arrival-services";
import {
  priceAddons,
  serviceCents,
  type AddonOption,
} from "../lib/booking-pricing";
import { baliDateParts } from "../lib/checkout";

const [vip, easy] = arrivals;

test("explicit DPS identities keep regular immigration distinct from VIP", () => {
  assert.equal(arrivalFor("fast-track-arrival-dps"), vip);
  assert.equal(arrivalFor("meet-greet-arrival-dps"), easy);
  assert.equal(arrivalFor("meet-greet-arrival-with-transfer-dps"), undefined);
  assert.equal(arrivalFor("fast-track-departure-dps"), undefined);
  assert.equal(vip.includesSignboard, true);
  assert.equal(easy.includesSignboard, false);
  assert.match(vip.steps.join(" "), /VIP immigration/);
  assert.match(easy.steps.join(" "), /regular immigration.*again near baggage/);
  assert.doesNotMatch(
    [...easy.steps, ...easy.inclusions].join(" "),
    /VIP|signboard|fast track/i,
  );
  for (const service of arrivals) {
    assert.equal(
      service.includesTransfer ||
        service.includesVisaFee ||
        service.includesPorter,
      false,
    );
    for (const field of [
      "id",
      "priceAdultUsd",
      "isActive",
      "images",
      "addons",
      "slug",
    ])
      assert.equal(field in productContent(service), false);
  }
});

test("historical instructions win over current product and old rows use slug fallback", () => {
  const product = { slug: easy.slug };
  assert.equal(bookedArrival({ product, arrivalSnapshot: null }), easy);
  const saved = arrivalSnapshot(vip);
  assert.deepEqual(bookedArrival({ product, arrivalSnapshot: saved }), saved);
  assert.equal(
    bookedArrival({ product, arrivalSnapshot: { steps: [] } }),
    easy,
  );
});

test("WITA midnight and leap day round trip independently of device time", () => {
  const value = parseBaliTime("2028-03-01T00:05")!;
  assert.equal(value.toISOString(), "2028-02-29T16:05:00.000Z");
  assert.deepEqual(baliDateParts(value), { date: "2028-03-01", time: "00:05" });
  for (const invalid of [
    "2027-02-29T09:30",
    "2028-04-31T01:00",
    "2028-01-01T24:00",
    "",
  ])
    assert.equal(parseBaliTime(invalid), null);
});

test("lead time includes the exact boundary and excludes past dates", () => {
  const now = Date.UTC(2027, 1, 1);
  const arrival = new Date(now + 3 * 3600000);
  assert.ok(withinBookingWindow(arrival, 3, now));
  assert.ok(!withinBookingWindow(arrival, 3, now + 1));
  assert.ok(!withinBookingWindow(new Date(now - 1), 0, now));
});

const zone: AddonOption = {
  id: "zone",
  name: "Zone 1",
  description: null,
  groupName: transferGroup,
  pricing: "PER_BOOKING",
  selectMode: "SINGLE",
  priceUsd: 13.5,
  vehicleCapacity: 3,
};

test("transfer charges use vehicle quantities and include every traveler", () => {
  const counts = { adults: 2, children: 1, infants: 1 };
  const base = serviceCents(
    "AIRPORT_SERVICE",
    { priceAdultUsd: 45, priceChildUsd: 30, priceInfantUsd: 0 },
    counts,
  );
  assert.equal(base, 12000);
  const request = [{ addonId: "zone", quantity: 1 }];
  assert.ok("error" in priceAddons([zone], request, 4));
  assert.ok(
    "error" in priceAddons([{ ...zone, vehicleCapacity: null }], request, 1),
  );
  const quote = priceAddons([zone], [{ addonId: "zone", quantity: 2 }], 4);
  assert.ok("cents" in quote);
  assert.equal(base + quote.cents, 14700);
  assert.deepEqual(priceAddons([zone], [], 4), { cents: 0, rows: [] });
});
