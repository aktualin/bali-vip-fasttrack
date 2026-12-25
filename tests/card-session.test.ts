import assert from "node:assert/strict";
import test from "node:test";

import {
  cardSessionRequest,
  componentsSdkKeyOf,
} from "../lib/payments/config";

const booking = {
  code: "BVF-M6HG6P3Q",
  productName: "VIP Fast Track Arrival — Bali (DPS)",
  contactFirstName: "Test",
  contactLastName: "Guest",
  contactEmail: "test-guest@example.com",
};
const origin = "https://bali-vip-fasttrack-theta.vercel.app";

test("card session is COMPONENTS mode, CARDS-only, IDR, automatic capture", () => {
  const body = cardSessionRequest(origin, "BVF-M6HG6P3Q-1", 1492749, booking);
  assert.equal(body.mode, "COMPONENTS");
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

test("components_configuration origins exactly match the page origin; return_url is the booking", () => {
  const body = cardSessionRequest(origin, "BVF-M6HG6P3Q-1", 1000, booking);
  // origins must be the bare origin (no trailing slash) or the SDK refuses.
  assert.deepEqual(body.components_configuration.origins, [origin]);
  assert.equal(
    body.components_configuration.return_url,
    origin + "/booking/BVF-M6HG6P3Q",
  );
});

test("return_url percent-encodes the booking code", () => {
  const body = cardSessionRequest(origin, "x", 1000, {
    ...booking,
    code: "a b/c",
  });
  assert.equal(
    body.components_configuration.return_url,
    origin + "/booking/a%20b%2Fc",
  );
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

test("billing address is carried as a JSON STRING in session metadata (Xendit rejects nested values)", () => {
  const billing = { address: "Jl. Raya Kuta 1", city: "Denpasar", postalCode: "80111", country: "ID" };
  const body = cardSessionRequest(origin, "BVF-M6HG6P3Q-1", 1000, booking, billing);
  const meta = (body as { metadata?: Record<string, string> }).metadata;
  assert.equal(typeof meta?.billing_address, "string");
  assert.deepEqual(JSON.parse(meta!.billing_address), billing);
  // No billing / all-empty billing → no metadata key at all.
  const none = cardSessionRequest(origin, "x", 1000, booking);
  assert.equal((none as { metadata?: unknown }).metadata, undefined);
  const empty = cardSessionRequest(origin, "x", 1000, booking, { address: "", city: "", postalCode: "", country: "" });
  assert.equal((empty as { metadata?: unknown }).metadata, undefined);
});

test("componentsSdkKeyOf returns the key only for an ACTIVE session with a key", () => {
  assert.equal(
    componentsSdkKeyOf({ status: "ACTIVE", components_sdk_key: "sdk-key-123" }),
    "sdk-key-123",
  );
});

test("componentsSdkKeyOf throws for non-ACTIVE or missing key (never hand out a dead key)", () => {
  for (const session of [
    { status: "COMPLETED", components_sdk_key: "k" },
    { status: "EXPIRED", components_sdk_key: "k" },
    { status: "CANCELED", components_sdk_key: "k" },
    { status: "ACTIVE", components_sdk_key: null },
    { status: "ACTIVE", components_sdk_key: undefined },
    { status: "ACTIVE" },
  ]) {
    assert.throws(() => componentsSdkKeyOf(session), /Inactive session/);
  }
});
