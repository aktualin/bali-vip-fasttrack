import assert from "node:assert/strict";
import test from "node:test";

import { cardSessionRequest } from "../lib/payments/config";

const booking = {
  code: "BVF-M6HG6P3Q",
  productName: "VIP Fast Track Arrival — Bali (DPS)",
  contactFirstName: "Test",
  contactLastName: "Guest",
  contactEmail: "test-guest@example.com",
};
const origin = "https://bali-vip-fasttrack-theta.vercel.app";

test("card session is PAYMENT_LINK (hosted redirect), CARDS-only, IDR, auto capture", () => {
  const body = cardSessionRequest(origin, "BVF-M6HG6P3Q-1", 1492749, booking);
  assert.equal(body.mode, "PAYMENT_LINK");
  assert.equal(body.session_type, "PAY");
  assert.deepEqual(body.allowed_payment_channels, ["CARDS"]);
  assert.equal(body.currency, "IDR");
  assert.equal(body.country, "ID");
  assert.equal(body.capture_method, "AUTOMATIC");
  assert.equal(body.allow_save_payment_method, "DISABLED");
  assert.equal(body.amount, 1492749);
  assert.equal(body.reference_id, "BVF-M6HG6P3Q-1");
  assert.equal(body.description, booking.productName);
});

test("success returns via the Xendit settle route; cancel returns to the booking", () => {
  const body = cardSessionRequest(origin, "BVF-M6HG6P3Q-1", 1000, booking);
  assert.equal(
    body.success_return_url,
    origin + "/api/bookings/BVF-M6HG6P3Q/xendit",
  );
  assert.equal(body.cancel_return_url, origin + "/booking/BVF-M6HG6P3Q");
});

test("return URLs percent-encode the booking code", () => {
  const body = cardSessionRequest(origin, "x", 1000, {
    ...booking,
    code: "a b/c",
  });
  assert.equal(
    body.success_return_url,
    origin + "/api/bookings/a%20b%2Fc/xendit",
  );
  assert.equal(body.cancel_return_url, origin + "/booking/a%20b%2Fc");
});

test("customer reference strips non-alphanumerics; email kept when <= 50 chars", () => {
  const body = cardSessionRequest(origin, "BVF-M6HG6P3Q-1", 1000, booking);
  assert.equal(body.customer.reference_id, "BVFM6HG6P3Q1");
  assert.equal(body.customer.type, "INDIVIDUAL");
  assert.equal(body.customer.email, "test-guest@example.com");
  assert.equal(body.customer.individual_detail.given_names, "Test");
  assert.equal(body.customer.individual_detail.surname, "Guest");
});

test("over-long email is dropped; missing surname is undefined", () => {
  const body = cardSessionRequest(origin, "x", 1000, {
    ...booking,
    contactEmail: "a".repeat(51) + "@example.com",
    contactLastName: null,
  });
  assert.equal(body.customer.email, undefined);
  assert.equal(body.customer.individual_detail.surname, undefined);
});
