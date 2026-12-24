"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatIdr, formatUsd } from "@/lib/format";

interface PaymentStepProps {
  bookingCode: string;
  totalUsd: number;
  chargeAmountIdr: number;
  configured: boolean;
  hasPendingPayment: boolean;
}

export function PaymentStep({
  bookingCode,
  totalUsd,
  chargeAmountIdr,
  configured,
  hasPendingPayment,
}: PaymentStepProps) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);

  // Submitting the longer passenger form preserves its scroll position.
  useEffect(() => {
    const title = heading.current;
    if (title && title.getBoundingClientRect().top < 0) {
      window.scrollTo(0, 0);
      title.focus({ preventScroll: true });
    }
  }, []);
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState("");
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

  return (
    <section className="form-panel">
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">
        Payment
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        Review your total, then choose a payment method on Xendit.
      </p>
      <dl className="my-5 space-y-3 rounded-2xl bg-slate-50 p-4">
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
          Xendit checkout is not configured for this booking. No payment has
          been taken.
        </p>
      ) : (
        hasPendingPayment && (
          <p role="status" className="text-sm text-slate-600">
            Waiting for Xendit to confirm payment. If you already paid, check My
            Booking before trying again.
          </p>
        )
      )}
      {message && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {message}
        </p>
      )}
      <button
        type="button"
        onClick={pay}
        disabled={!configured || opening}
        className="primary-action mt-5 w-full"
      >
        {opening
          ? "Opening Xendit…"
          : hasPendingPayment
            ? "Resume Xendit checkout"
            : "Pay with Xendit"}
      </button>
    </section>
  );
}
