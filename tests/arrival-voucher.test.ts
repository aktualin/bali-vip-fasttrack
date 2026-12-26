import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ArrivalInstructions } from "../components/site/arrival-info";
import { PaymentReceipt } from "../components/site/checkout/payment-receipt";
import { arrivals, arrivalSnapshot } from "../lib/arrival-services";

const [express, easy] = arrivals;
const booking = {
  product: { slug: express.slug, locationLabel: "DPS" },
  serviceDate: new Date("2028-02-29T16:05:00Z"),
  signboardName: "Group A",
  locationAddress: "Test Hotel",
  arrivalSnapshot: arrivalSnapshot(express),
};

function instructions(overrides: Partial<typeof booking> = {}, voucher = true) {
  return renderToStaticMarkup(
    createElement(ArrivalInstructions, {
      booking: { ...booking, ...overrides },
      voucher,
    }),
  );
}

// Support contacts come from env (owner decision 2026-12-26: our own numbers,
// never Tondest's). Pin them per test so the suite is deterministic.
function withSupportEnv<T>(vars: Record<string, string>, run: () => T): T {
  const keys = ["ARRIVAL_SUPPORT_WHATSAPP", "WHATSAPP_NUMBER"];
  const saved = keys.map((key) => [key, process.env[key]] as const);
  try {
    for (const key of keys) delete process.env[key];
    Object.assign(process.env, vars);
    return run();
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("ARR-019 Express voucher prints the sign, VIP steps and official registration link", () => {
  const html = withSupportEnv({ WHATSAPP_NUMBER: "6281234567890" }, () =>
    instructions(),
  );
  assert.match(html, /Welcome sign · Group A/);
  assert.match(html, /VIP immigration lane/);
  assert.match(html, /href="https:\/\/allindonesia\.imigrasi\.go\.id\/"/);
  assert.match(html, /href="https:\/\/wa\.me\/6281234567890"/);
  assert.doesNotMatch(html, /tondest|mailto:/i);
  assert.doesNotMatch(html, /departure|regular immigration/i);
});

test("Arrival support prefers the dedicated arrival number over the site WhatsApp", () => {
  const html = withSupportEnv(
    {
      ARRIVAL_SUPPORT_WHATSAPP: "+628999000111",
      WHATSAPP_NUMBER: "6281234567890",
    },
    () => instructions(),
  );
  assert.match(html, /href="https:\/\/wa\.me\/628999000111"/);
  assert.doesNotMatch(html, /6281234567890/);
});

test("Arrival support falls back to the help center when no valid number is configured", () => {
  const html = withSupportEnv(
    { ARRIVAL_SUPPORT_WHATSAPP: "", WHATSAPP_NUMBER: "not-a-number" },
    () => instructions(),
  );
  assert.match(html, /href="\/page\/faq"/);
  assert.doesNotMatch(html, /wa\.me|mailto:|tondest/i);
});

test("ARR-020 Easy voucher never promises VIP or a sign even with stale signboard data", () => {
  const html = instructions({
    arrivalSnapshot: arrivalSnapshot(easy),
    product: { ...booking.product, slug: easy.slug },
  });
  assert.match(html, /regular immigration/i);
  assert.match(html, /again near baggage claim/);
  assert.doesNotMatch(html, /VIP|Welcome sign|Group A|departure/i);
});

test("Arrival summary uses Bali time and escapes passenger text", () => {
  const html = instructions({ signboardName: "<Group>" }, false);
  assert.match(html, /Mar 1, 2028.*12:05 AM WITA/);
  assert.match(html, /Destination · Test Hotel/);
  assert.match(html, /&lt;Group&gt;/);
  assert.doesNotMatch(html, /<Group>/);
});

test("Other services do not render any Arrival instructions", () => {
  const html = renderToStaticMarkup(
    createElement(ArrivalInstructions, {
      booking: {
        ...booking,
        product: { slug: "fast-track-departure-dps" },
        arrivalSnapshot: null,
      },
    }),
  );
  assert.equal(html, "");
});

test("Invoice keeps arrival instructions outside the invoice paragraph for React hydration", () => {
  const receipt = {
    ...booking,
    productName: express.name,
    code: "TEST",
    payments: [
      {
        status: "PAID",
        provider: "XENDIT",
        orderId: "TEST-ORDER",
        amountUsd: 45,
        paidAt: booking.serviceDate,
      },
    ],
    voucherCode: "TEST-VOUCHER",
  };
  const html = renderToStaticMarkup(
    createElement(PaymentReceipt, {
      booking: receipt as unknown as Parameters<
        typeof PaymentReceipt
      >[0]["booking"],
    }),
  );
  assert.match(
    html,
    /TEST-ORDER<\/span><\/p><section[^>]*><h3[^>]*>DPS arrival/,
  );
  assert.match(html, /href="\/voucher\/TEST-VOUCHER"/);
});
