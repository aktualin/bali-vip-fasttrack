"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { backToDetails } from "@/app/(site)/booking/[code]/actions";
import { formatIdr, formatUsd } from "@/lib/format";

interface PaymentStepProps {
  bookingCode: string;
  totalUsd: number;
  chargeAmountIdr: number;
  configured: boolean;
  hasPendingPayment: boolean;
}

type Method = "card" | "paypal";

/**
 * Checkout step 3 — "Choose Payment Method" (tondest-style): an accordion
 * radio list of methods. Card is served by the configured gateway (Xendit
 * checkout); PayPal is listed but not wired yet (lib/payments/paypal.ts is a
 * stub), so it stays disabled.
 */
export function PaymentStep({
  bookingCode,
  totalUsd,
  chargeAmountIdr,
  configured,
  hasPendingPayment,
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
  const [method, setMethod] = useState<Method>("card");
  const [openMethod, setOpenMethod] = useState<Method | null>("card");
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState("");
  const [backPending, startBackTransition] = useTransition();
  const url = "/api/bookings/" + bookingCode;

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
          router.refresh();
        }
      } catch {
        // The next poll or a manual refresh will retry.
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [url, hasPendingPayment, router]);

  async function pay() {
    setOpening(true);
    setMessage("");
    try {
      const response = await fetch(url + "/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountIdr: chargeAmountIdr }),
      });
      const data = await response.json();
      if (!response.ok) setMessage(data.error || "Could not start payment.");
      else if (data.refresh) router.refresh();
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
        {/* Credit / Debit Card — served by the configured Xendit checkout. */}
        <div className="overflow-hidden rounded-2xl border border-ivory-200">
          <button
            type="button"
            aria-expanded={openMethod === "card"}
            onClick={() => {
              setMethod("card");
              setOpenMethod(openMethod === "card" ? null : "card");
            }}
            className="flex w-full items-center justify-between bg-slate-50 px-4 py-3 text-left text-sm font-semibold text-navy-900 transition hover:bg-slate-100"
          >
            Credit / Debit Card
            <span aria-hidden>{openMethod === "card" ? "▲" : "▼"}</span>
          </button>
          {openMethod === "card" && (
            <label className="flex cursor-pointer items-center gap-3 bg-white px-4 py-3.5 text-sm text-navy-900">
              <input
                type="radio"
                name="paymentMethod"
                value="card"
                checked={method === "card"}
                onChange={() => setMethod("card")}
                className="h-4 w-4 accent-blue-600"
              />
              Credit / Debit Card
            </label>
          )}
        </div>

        {/* PayPal — listed like tondest, but the adapter is still a stub. */}
        <div className="overflow-hidden rounded-2xl border border-ivory-200 opacity-70">
          <button
            type="button"
            aria-expanded={openMethod === "paypal"}
            onClick={() =>
              setOpenMethod(openMethod === "paypal" ? null : "paypal")
            }
            className="flex w-full items-center justify-between bg-slate-50 px-4 py-3 text-left text-sm font-semibold text-navy-900 transition hover:bg-slate-100"
          >
            PayPal
            <span aria-hidden>{openMethod === "paypal" ? "▲" : "▼"}</span>
          </button>
          {openMethod === "paypal" && (
            <div className="flex items-center gap-3 bg-white px-4 py-3.5 text-sm text-slate-500">
              <input
                type="radio"
                name="paymentMethod"
                value="paypal"
                disabled
                className="h-4 w-4 accent-blue-600"
              />
              Pay with PayPal (you&rsquo;ll be redirected) —{" "}
              <span className="font-semibold">coming soon</span>
            </div>
          )}
        </div>
      </div>

      <dl className="my-5 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm">
        <div className="flex justify-between">
          <dt>Booking total</dt>
          <dd>{formatUsd(totalUsd)}</dd>
        </div>
        <div className="flex justify-between font-semibold">
          <dt>Pay in IDR</dt>
          <dd>{formatIdr(chargeAmountIdr)}</dd>
        </div>
      </dl>

      {!configured ? (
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
          disabled={!configured || method !== "card" || opening}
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
