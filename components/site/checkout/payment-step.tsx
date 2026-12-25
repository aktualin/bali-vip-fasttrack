"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { backToDetails } from "@/app/(site)/booking/[code]/actions";
import { bookingPath } from "@/lib/checkout";
import { formatIdr, formatUsd } from "@/lib/format";

interface PaymentStepProps {
  bookingCode: string;
  totalUsd: number;
  /** What the card gateway (Xendit) will charge, integer IDR. */
  chargeAmountIdr: number;
  /** What PayPal will charge, USD (its IDR orders are rejected by the API). */
  chargeAmountUsd: number;
  /** Xendit checkout configured for this booking. */
  cardConfigured: boolean;
  /** PayPal checkout configured for this booking. */
  paypalConfigured: boolean;
  /** Provider of the live PENDING attempt, when the guest has one. */
  pendingProvider: "XENDIT" | "PAYPAL" | null;
}

type Method = "card" | "paypal";

/**
 * Checkout step 3 — "Choose Payment Method" (tondest-style), rendered at
 * /booking/[code]/payments: an accordion radio list of methods. Both options
 * drive the same workflow (POST /api/bookings/<code>/payment with the chosen
 * method): card is served by the Xendit hosted checkout, PayPal by the Orders
 * v2 approval redirect. An option is only selectable when its gateway is
 * configured; a pending attempt pre-selects its own provider so "Resume
 * checkout" continues the same gateway (switching method server-side closes
 * the old attempt first — a booking can never end up with two live payment
 * links).
 *
 * State changes that can move the wizard off this step navigate to the
 * parent booking URL (router.replace): settled → the Result step renders
 * there; still payable (e.g. a stale husk was closed) → the parent page
 * bounces straight back here with a fresh quote.
 */
export function PaymentStep({
  bookingCode,
  totalUsd,
  chargeAmountIdr,
  chargeAmountUsd,
  cardConfigured,
  paypalConfigured,
  pendingProvider,
}: PaymentStepProps) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);

  // Returning from a longer form preserves scroll; jump back to the top.
  useEffect(() => {
    const title = heading.current;
    if (title && title.getBoundingClientRect().top < 0) {
      window.scrollTo(0, 0);
      title.focus({ preventScroll: true });
    }
  }, []);

  const hasPendingPayment = pendingProvider !== null;
  const initialMethod: Method =
    pendingProvider === "PAYPAL"
      ? "paypal"
      : pendingProvider === "XENDIT"
        ? "card"
        : cardConfigured
          ? "card"
          : "paypal";
  const [method, setMethod] = useState<Method>(initialMethod);
  const [openMethod, setOpenMethod] = useState<Method | null>(initialMethod);
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState("");
  const [backPending, startBackTransition] = useTransition();
  const url = "/api/bookings/" + bookingCode;
  const parentUrl = bookingPath(bookingCode);
  const methodConfigured = method === "card" ? cardConfigured : paypalConfigured;

  useEffect(() => {
    if (!hasPendingPayment) return;
    let polls = 0;
    const timer = setInterval(async () => {
      if (++polls >= 20) clearInterval(timer);
      try {
        const response = await fetch(url + "/status", { cache: "no-store" });
        if (!response.ok) return;
        const status = await response.json();
        if (
          status.bookingStatus !== "PENDING" ||
          status.paymentStatus !== "PENDING"
        ) {
          clearInterval(timer);
          // The wizard has moved off the payment step — the parent booking
          // URL renders the outcome (Result, or bounces back here payable).
          router.replace(parentUrl);
        }
      } catch {
        // The next poll or a manual refresh will retry.
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [url, parentUrl, hasPendingPayment, router]);

  async function pay() {
    setOpening(true);
    setMessage("");
    try {
      const response = await fetch(url + "/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          method === "card"
            ? { method, amountIdr: chargeAmountIdr }
            : { method, amountUsdCents: Math.round(chargeAmountUsd * 100) },
        ),
      });
      const data = await response.json();
      if (!response.ok) setMessage(data.error || "Could not start payment.");
      else if (data.refresh) router.replace(parentUrl);
      else if (data.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }
    } catch {
      setMessage("Could not connect. Please try again.");
    }
    setOpening(false);
  }

  function handleBack() {
    startBackTransition(async () => {
      await backToDetails(bookingCode);
    });
  }

  const methods: {
    id: Method;
    label: string;
    configured: boolean;
    hint: string;
  }[] = [
    {
      id: "card",
      label: "Credit / Debit Card",
      configured: cardConfigured,
      hint: "Pay by card on the secure Xendit checkout (you'll be redirected).",
    },
    {
      id: "paypal",
      label: "PayPal",
      configured: paypalConfigured,
      hint: "Pay with your PayPal balance or linked account (you'll be redirected).",
    },
  ];

  return (
    <section className="form-panel">
      <h2
        ref={heading}
        tabIndex={-1}
        className="font-display text-xl font-semibold text-navy-900 outline-none"
      >
        Choose Payment Method
      </h2>

      <div className="mt-5 space-y-3">
        {methods.map((option) => (
          <div
            key={option.id}
            className={`overflow-hidden rounded-2xl border border-ivory-200${option.configured ? "" : " opacity-70"}`}
          >
            <button
              type="button"
              aria-expanded={openMethod === option.id}
              onClick={() => {
                setOpenMethod(openMethod === option.id ? null : option.id);
                if (option.configured) setMethod(option.id);
              }}
              className="flex w-full items-center justify-between bg-slate-50 px-4 py-3 text-left text-sm font-semibold text-navy-900 transition hover:bg-slate-100"
            >
              {option.label}
              <span aria-hidden>{openMethod === option.id ? "▲" : "▼"}</span>
            </button>
            {openMethod === option.id && (
              <label className="flex items-center gap-3 bg-white px-4 py-3.5 text-sm text-navy-900">
                <input
                  type="radio"
                  name="paymentMethod"
                  value={option.id}
                  checked={method === option.id}
                  disabled={!option.configured}
                  onChange={() => setMethod(option.id)}
                  className={`h-4 w-4 accent-blue-600${option.configured ? " cursor-pointer" : ""}`}
                />
                <span className={option.configured ? "" : "text-slate-500"}>
                  {option.configured ? (
                    option.hint
                  ) : (
                    <>
                      {option.label} —{" "}
                      <span className="font-semibold">
                        temporarily unavailable
                      </span>
                    </>
                  )}
                </span>
              </label>
            )}
          </div>
        ))}
      </div>

      <dl className="my-5 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm">
        <div className="flex justify-between">
          <dt>Booking total (incl. add-ons)</dt>
          <dd>{formatUsd(totalUsd)}</dd>
        </div>
        <div className="flex justify-between font-semibold">
          {method === "card" ? (
            <>
              <dt>Pay in IDR</dt>
              <dd>{formatIdr(chargeAmountIdr)}</dd>
            </>
          ) : (
            <>
              <dt>Pay in USD</dt>
              <dd>{formatUsd(chargeAmountUsd)}</dd>
            </>
          )}
        </div>
        {method === "paypal" && (
          <p className="text-xs text-slate-500">
            PayPal converts to your own currency at checkout, at its exchange
            rate.
          </p>
        )}
      </dl>

      {!cardConfigured && !paypalConfigured ? (
        <p role="status" className="text-sm text-amber-800">
          Online checkout is not configured for this booking. No payment has
          been taken.
        </p>
      ) : (
        hasPendingPayment && (
          <p role="status" className="text-sm text-slate-600">
            Waiting for the payment provider to confirm. If you already paid,
            check My Booking before trying again.
          </p>
        )
      )}
      {message && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {message}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleBack}
          disabled={backPending || hasPendingPayment || opening}
          className="rounded-full border border-ivory-300 px-5 py-3 text-sm font-semibold text-navy-900 transition hover:border-blue-300 hover:text-blue-700"
        >
          {backPending ? "Loading…" : "← Back"}
        </button>
        <button
          type="button"
          onClick={pay}
          disabled={!methodConfigured || opening}
          className="primary-action min-w-48 flex-1 sm:flex-none"
        >
          {opening
            ? "Opening secure checkout…"
            : hasPendingPayment
              ? "Resume checkout"
              : "Book Now"}
        </button>
      </div>
      <p className="mt-3 text-center text-xs text-slate-500 sm:text-left">
        Full payment — no deposit.
      </p>
    </section>
  );
}
