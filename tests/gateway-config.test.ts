import assert from "node:assert/strict";
import test from "node:test";

import {
  paypalCheckoutOrigin,
  paypalLiveMode,
  xenditCheckoutOrigin,
} from "../lib/payments/config";

const xenditEnv = {
  appUrl: "https://shop.example.com",
  secretKey: "xnd_development_abc123",
  webhookVerifyToken: "callback-token",
};
const xenditOff = { testRates: false, localRates: false } as const;

const paypalEnv = {
  appUrl: "https://shop.example.com",
  clientId: "client-id",
  clientSecret: "client-secret",
};
const paypalOff = { testRates: false } as const;

// --- Xendit -------------------------------------------------------------------

test("xendit: https APP_URL + credentials → origin", () => {
  assert.equal(
    xenditCheckoutOrigin(xenditEnv, xenditOff),
    "https://shop.example.com",
  );
});

test("xendit: http APP_URL never enables checkout — localhost needs a tunnel", () => {
  for (const appUrl of [
    "http://localhost:3000",
    "http://127.0.0.1:3100",
    "ftp://shop.example.com",
  ]) {
    assert.equal(
      xenditCheckoutOrigin({ ...xenditEnv, appUrl }, xenditOff),
      null,
      appUrl,
    );
  }
});

test("xendit: broken, empty or credentialed APP_URL → null", () => {
  for (const appUrl of [
    "not a url",
    "",
    "   ",
    undefined,
    null,
    "https://user:pass@shop.example.com",
  ]) {
    assert.equal(
      xenditCheckoutOrigin({ ...xenditEnv, appUrl }, xenditOff),
      null,
      String(appUrl),
    );
  }
});

test("xendit: APP_URL reduces to its origin, whitespace is trimmed", () => {
  assert.equal(
    xenditCheckoutOrigin(
      { ...xenditEnv, appUrl: "  https://shop.example.com/booking/x?q=1 " },
      xenditOff,
    ),
    "https://shop.example.com",
  );
});

test("xendit: missing or blank credentials → null", () => {
  for (const env of [
    { ...xenditEnv, secretKey: "" },
    { ...xenditEnv, secretKey: "   " },
    { ...xenditEnv, secretKey: undefined },
    { ...xenditEnv, webhookVerifyToken: "" },
    { ...xenditEnv, webhookVerifyToken: null },
  ]) {
    assert.equal(xenditCheckoutOrigin(env, xenditOff), null);
  }
});

test("xendit: test-rate bookings need local rates AND a development key", () => {
  // The local sandbox scenario: local DB + development key.
  assert.equal(
    xenditCheckoutOrigin(xenditEnv, { testRates: true, localRates: true }),
    "https://shop.example.com",
  );
  // No local DB → never charge a test-rate booking.
  assert.equal(
    xenditCheckoutOrigin(xenditEnv, { testRates: true, localRates: false }),
    null,
  );
  // A production key must never see test-rate bookings.
  assert.equal(
    xenditCheckoutOrigin(
      { ...xenditEnv, secretKey: "xnd_production_abc123" },
      { testRates: true, localRates: true },
    ),
    null,
  );
});

// --- PayPal -------------------------------------------------------------------

test("paypal: sandbox is the default; https + credentials → origin", () => {
  assert.equal(paypalCheckoutOrigin(paypalEnv, paypalOff), "https://shop.example.com");
  assert.equal(
    paypalCheckoutOrigin({ ...paypalEnv, mode: "sandbox" }, paypalOff),
    "https://shop.example.com",
  );
  assert.equal(
    paypalCheckoutOrigin({ ...paypalEnv, mode: undefined }, paypalOff),
    "https://shop.example.com",
  );
  // Live mode with real bookings is allowed (non-test rates).
  assert.equal(
    paypalCheckoutOrigin({ ...paypalEnv, mode: "live" }, paypalOff),
    "https://shop.example.com",
  );
});

test("paypal: http/localhost, broken or credentialed APP_URL → null", () => {
  for (const appUrl of [
    "http://localhost:3000",
    "nope",
    "",
    undefined,
    "https://u:p@shop.example.com",
  ]) {
    assert.equal(
      paypalCheckoutOrigin({ ...paypalEnv, appUrl }, paypalOff),
      null,
      String(appUrl),
    );
  }
});

test("paypal: missing credentials → null", () => {
  assert.equal(
    paypalCheckoutOrigin({ ...paypalEnv, clientId: " " }, paypalOff),
    null,
  );
  assert.equal(
    paypalCheckoutOrigin({ ...paypalEnv, clientSecret: undefined }, paypalOff),
    null,
  );
});

test("paypal: test-rate bookings never touch live mode", () => {
  assert.equal(
    paypalCheckoutOrigin({ ...paypalEnv, mode: "live" }, { testRates: true }),
    null,
  );
  assert.equal(
    paypalCheckoutOrigin({ ...paypalEnv, mode: " LIVE " }, { testRates: true }),
    null,
  );
  assert.equal(
    paypalCheckoutOrigin(
      { ...paypalEnv, mode: "sandbox" },
      { testRates: true },
    ),
    "https://shop.example.com",
  );
});

test("paypalLiveMode: only an explicit 'live' (trimmed, any case) is live", () => {
  assert.equal(paypalLiveMode("live"), true);
  assert.equal(paypalLiveMode("LIVE"), true);
  assert.equal(paypalLiveMode(" Live "), true);
  assert.equal(paypalLiveMode("sandbox"), false);
  assert.equal(paypalLiveMode(""), false);
  assert.equal(paypalLiveMode(undefined), false);
  assert.equal(paypalLiveMode(null), false);
});
