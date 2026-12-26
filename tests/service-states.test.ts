// Phase 11: loading and error states every public service route relies on.
import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import ServiceError from "../components/site/service-error";
import { CheckoutSkeleton } from "../components/site/checkout/skeleton";

test("ServiceError announces itself, offers retry and a safe booking lookup", () => {
  const html = renderToStaticMarkup(
    createElement(ServiceError, { retry: () => {} }),
  );
  assert.match(html, /role="alert"/);
  assert.match(html, /We couldn’t load this page/);
  assert.match(html, /Try again/);
  assert.match(html, /href="\/cek-booking"/);
  // A failed load must never invite a second payment.
  assert.match(html, /check your booking status before paying again/);
  assert.doesNotMatch(html, /pay now/i);
});

test("CheckoutSkeleton renders a deterministic loading state", () => {
  const html = renderToStaticMarkup(createElement(CheckoutSkeleton));
  assert.ok(html.length > 0);
  assert.match(html, /animate-pulse/);
});