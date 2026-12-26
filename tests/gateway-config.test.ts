import assert from "node:assert/strict";
import test from "node:test";

import {
  isTransientGatewayError,
  paypalCheckoutOrigin,
  paypalLiveMode,
  paypalReturnUrls,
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

test("paypal success returns through the capture route; cancel to the booking page", () => {
  const urls = paypalReturnUrls(paypalEnv.appUrl!, "BVF-M6HG6P3Q");
  // Settling on return means a paid guest lands on the receipt, not /payments.
  assert.equal(
    urls.returnUrl,
    "https://shop.example.com/api/bookings/BVF-M6HG6P3Q/paypal",
  );
  assert.equal(
    urls.cancelUrl,
    "https://shop.example.com/booking/BVF-M6HG6P3Q",
  );
});

test("paypal return URLs percent-encode the code", () => {
  const urls = paypalReturnUrls("https://shop.example.com", "a b/c");
  assert.equal(
    urls.returnUrl,
    "https://shop.example.com/api/bookings/a%20b%2Fc/paypal",
  );
  assert.equal(
    urls.cancelUrl,
    "https://shop.example.com/booking/a%20b%2Fc",
  );
});

test("isTransientGatewayError: network/timeout/5xx/429 retry; 4xx and payload errors do not", () => {
  // Transient — safe to retry with a fresh attempt row.
  assert.equal(isTransientGatewayError(new TypeError("fetch failed")), true);
  assert.equal(
    isTransientGatewayError(new DOMException("timeout", "TimeoutError")),
    true,
  );
  for (const msg of [
    "Xendit HTTP 500",
    "Xendit HTTP 502",
    "Xendit HTTP 503",
    "Xendit HTTP 429",
    "PayPal HTTP 500",
    "PayPal HTTP 503",
    "PayPal auth HTTP 503",
  ]) {
    assert.equal(isTransientGatewayError(new Error(msg)), true, msg);
  }
  // Deterministic — retrying would just repeat the refusal.
  for (const msg of [
    "Xendit HTTP 400",
    "Xendit HTTP 401",
    "Xendit HTTP 409",
    "PayPal HTTP 422",
    "Payment mismatch",
    "Checkout not configured",
    "Inactive session",
    "Unexpected checkout host",
    "Invalid payment amount",
  ]) {
    assert.equal(isTransientGatewayError(new Error(msg)), false, msg);
  }
  assert.equal(isTransientGatewayError("not an error"), false);
  assert.equal(isTransientGatewayError(null), false);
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
