"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { formatIdr, formatUsd } from "@/lib/format";

// Minimal typing for the Midtrans Snap frontend SDK (window.snap).
declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks?: {
          onSuccess?: (result: unknown) => void;
          onPending?: (result: unknown) => void;
          onError?: (result: unknown) => void;
          onClose?: () => void;
        },
      ) => void;
    };
  }
}

interface PaymentStepProps {
  bookingCode: string;
  totalUsd: number;
  chargeAmountIdr: number;
  midtransClientKey: string;
  midtransIsProduction: boolean;
  hasPendingPayment: boolean;
}

type Phase = "idle" | "starting" | "opened" | "checking" | "error";

export function PaymentStep({
  bookingCode,
  totalUsd,
  chargeAmountIdr,
  midtransClientKey,
  midtransIsProduction,
  hasPendingPayment,
}: PaymentStepProps) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const snapSrc = midtransIsProduction
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js";

  /** Ask the server whether the payment landed; refresh the page when it did. */
  const pollStatus = useCallback(
    (attempts = 10) => {
      setPhase("checking");
      let remaining = attempts;
      pollTimer.current = setInterval(async () => {
        remaining -= 1;
        try {
          const response = await fetch(`/api/bookings/${bookingCode}/status`);
          if (response.ok) {
            const data = (await response.json()) as {
              bookingStatus: string;
              paymentStatus: string | null;
            };
            if (
              data.bookingStatus !== "PENDING" ||
              data.paymentStatus === "PAID"
            ) {
              if (pollTimer.current) clearInterval(pollTimer.current);
              router.refresh();
              return;
            }
          }
        } catch {
          // Network hiccup — keep polling until attempts run out.
        }
        if (remaining <= 0 && pollTimer.current) {
          clearInterval(pollTimer.current);
          setPhase("idle");
          setMessage(
            "Waiting for the payment to settle. You can close this page — check the status via My Booking.",
          );
        }
      }, 3000);
    },
    [bookingCode, router],
  );

  useEffect(() => {
    return () => {
      if (pollTimer.current) clearInterval(pollTimer.current);
    };
  }, []);

  async function handlePay() {
    setPhase("starting");
    setMessage(null);
    try {
      const response = await fetch(`/api/bookings/${bookingCode}/payment`, {
        method: "POST",
      });
      const data = (await response.json()) as
        | { token: string; redirectUrl: string }
        | { error: string };
      if (!response.ok || "error" in data) {
        setPhase("error");
        setMessage(
          "error" in data ? data.error : "Could not start the payment.",
        );
        return;
      }
      if (!window.snap) {
        // snap.js not loaded (blocked/offline) — fall back to hosted page.
        window.location.href = data.redirectUrl;
        return;
      }
      setPhase("opened");
      window.snap.pay(data.token, {
        onSuccess: () => pollStatus(10),
        onPending: () => pollStatus(10),
        onError: () => {
          setPhase("error");
          setMessage("The payment could not be completed. Please try again.");
        },
        onClose: () => {
          setPhase("idle");
          setMessage("You closed the payment window. Try again when ready.");
        },
      });
    } catch {
      setPhase("error");
      setMessage("Network error while starting the payment.");
    }
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6">
      <Script
        src={snapSrc}
        data-client-key={midtransClientKey}
        strategy="afterInteractive"
      />

      <h2 className="text-lg font-bold text-zinc-950">Payment</h2>
      <p className="mt-1 text-sm text-zinc-500">
        Secure payment via Midtrans — card, bank transfer, e-wallet &amp; QRIS.
      </p>

      <dl className="mt-5 space-y-2 rounded-xl bg-zinc-50 p-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-zinc-500">Total (USD)</dt>
          <dd className="font-semibold text-zinc-950">{formatUsd(totalUsd)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-zinc-500">Charged as</dt>
          <dd className="font-semibold text-zinc-950">
            {formatIdr(chargeAmountIdr)}
          </dd>
        </div>
        <p className="pt-1 text-xs text-zinc-400">
          Midtrans settles in IDR at our daily exchange rate. Your bank may
          apply its own conversion for card payments.
        </p>
      </dl>

      {hasPendingPayment && phase === "idle" && (
        <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-700">
          A payment attempt is still pending. You can wait for it to settle or
          start a new payment attempt below.
        </p>
      )}

      {message && (
        <p
          role="status"
          className={`mt-4 rounded-md px-3 py-2 text-sm ${
            phase === "error"
              ? "bg-red-50 text-red-600"
              : "bg-sky-50 text-sky-700"
          }`}
        >
          {message}
        </p>
      )}

      <button
        type="button"
        onClick={handlePay}
        disabled={phase === "starting" || phase === "checking"}
        className="mt-5 w-full rounded-xl bg-sky-600 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
      >
        {phase === "starting"
          ? "Opening payment…"
          : phase === "checking"
            ? "Checking payment status…"
            : hasPendingPayment
              ? "Retry / New Payment Attempt"
              : "Pay Now"}
      </button>
      <p className="mt-2 text-center text-[11px] text-zinc-400">
        Sandbox mode for testing. No real money is charged while{" "}
        <code>MIDTRANS_IS_PRODUCTION=false</code>.
      </p>
    </div>
  );
}
