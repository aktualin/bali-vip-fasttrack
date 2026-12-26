"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { bookingPath } from "@/lib/checkout";
import { formatIdr, formatUsd } from "@/lib/format";

interface PaymentStepProps {
  bookingCode: string;
  totalUsd: number;
  /** What the card gateway (Xendit) charges, integer IDR. */
  chargeAmountIdr: number;
  /** What PayPal charges, USD. */
  chargeAmountUsd: number;
  cardConfigured: boolean;
  paypalConfigured: boolean;
  pendingProvider: "XENDIT" | "PAYPAL" | null;
  /** ISO deadline of the 5-minute payment window (null = no window). */
  deadlineAt: string | null;
}

type Method = "card" | "paypal";

// 1s-tick external clock store. getSnapshot MUST return a cached value (same
// value between store notifications) or useSyncExternalStore loops forever;
// the clock is only read inside the interval callback, never during render or
// prerender (server snapshot is undefined).
let cachedNow: number | undefined;
const clockSubs = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | null = null;
const tickSubscribe = (cb: () => void) => {
  clockSubs.add(cb);
  if (!clockTimer) {
    clockTimer = setInterval(() => {
      cachedNow = Date.now();
      clockSubs.forEach((s) => s());
    }, 1000);
  }
  return () => {
    clockSubs.delete(cb);
    if (clockSubs.size === 0 && clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  };
};
const nowSnapshot = () => cachedNow;
const serverNow = () => undefined;

function mmss(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function Logo({ name, className }: { name: string; className?: string }) {
  return (
    <Image
      src={`/images/payment/${name}.svg`}
      alt={name}
      width={64}
      height={24}
      unoptimized
      loading="lazy"
      className={className ?? "h-5 w-auto"}
    />
  );
}

/**
 * Checkout step 3 — "Payment" (tondest-style): a countdown-bound accordion of
 * Credit Card and PayPal. Card uses the ORIGINAL hosted flow: POST returns a
 * Xendit payment_link_url and the guest is REDIRECTED to Xendit's secure
 * checkout to enter their card (card data never touches our server). PayPal
 * redirects to its approval page. The guest has 5 minutes (deadlineAt); past
 * it the page locks and the server cancels the live gateway session.
 */
export function PaymentStep({
  bookingCode,
  totalUsd,
  chargeAmountIdr,
  chargeAmountUsd,
  cardConfigured,
  paypalConfigured,
  pendingProvider,
  deadlineAt,
}: PaymentStepProps) {
  const router = useRouter();
  const expiredNotifiedRef = useRef(false);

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
  const [terms, setTerms] = useState(false);
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState("");

  const apiUrl = "/api/bookings/" + bookingCode;
  const parentUrl = bookingPath(bookingCode);
  const deadline = deadlineAt ? Date.parse(deadlineAt) : null;
  const now = useSyncExternalStore(tickSubscribe, nowSnapshot, serverNow);
  const remaining =
    deadline !== null && now !== undefined ? deadline - now : null;
  const expired = remaining !== null && remaining <= 0;

  // When the window closes, tell the server once so it cancels the live
  // gateway session (nothing chargeable outlives the 5-minute limit).
  useEffect(() => {
    if (!expired || expiredNotifiedRef.current) return;
    expiredNotifiedRef.current = true;
    void fetch(apiUrl + "/payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method: "card", amountIdr: chargeAmountIdr }),
    }).catch(() => {});
  }, [expired, apiUrl, chargeAmountIdr]);

  // Fallback poll: the webhook may settle while the guest is on Xendit/PayPal
  // or idling; once settled, move to the booking Result.
  useEffect(() => {
    if (pendingProvider === null) return;
    let polls = 0;
    const timer = setInterval(async () => {
      if (++polls >= 40) {
        clearInterval(timer);
        return;
      }
      try {
        const res = await fetch(apiUrl + "/status", { cache: "no-store" });
        if (!res.ok) return;
        const s = await res.json();
        if (s.bookingStatus !== "PENDING" || s.paymentStatus !== "PENDING") {
          clearInterval(timer);
          router.replace(parentUrl);
        }
      } catch {
        // next poll retries
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [pendingProvider, apiUrl, parentUrl, router]);

  async function pay(method: Method) {
    setOpening(true);
    setMessage("");
    try {
      const res = await fetch(apiUrl + "/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          method === "card"
            ? { method, amountIdr: chargeAmountIdr }
            : { method, amountUsdCents: Math.round(chargeAmountUsd * 100) },
        ),
      });
      const data = await res.json();
      if (!res.ok) setMessage(data.error || "Could not start payment.");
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

  function selectMethod(m: Method) {
    setMethod(m);
    setOpenMethod(openMethod === m ? null : m);
    setMessage("");
  }

  const methods: {
    id: Method;
    label: string;
    sub: string;
    configured: boolean;
    badges: string[];
  }[] = [
    {
      id: "card",
      label: "Credit & Debit cards",
      sub: "Transaction fee may apply",
      configured: cardConfigured,
      badges: ["visa", "mastercard", "maestro"],
    },
    {
      id: "paypal",
      label: "Pay with Paypal",
      sub: "Transaction fee may apply",
      configured: paypalConfigured,
      badges: ["paypal"],
    },
  ];

  return (
    <section>
      <h2 className="font-display text-2xl font-bold text-navy-900">Payment</h2>
      <p className="mt-1 text-sm text-slate-600">
        Select a payment method and complete your payment within the time
        limit.
      </p>

      {remaining !== null && (
        <div
          className={`mt-4 flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold ${
            expired ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"
          }`}
          role="status"
        >
          <span className="flex items-center gap-2">
            <span aria-hidden>⏱</span>
            {expired ? "Payment time expired" : "Remaining payment time"}
          </span>
          <span className="font-mono text-base">
            {now === undefined ? "--:--" : mmss(remaining)}
          </span>
        </div>
      )}

      {expired ? (
        <p role="alert" className="mt-4 text-sm text-red-700">
          The 5-minute payment window has closed. This order can no longer be
          paid. You can cancel it below or create a new booking.
        </p>
      ) : (
        <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {methods.map((option) => (
            <div
              key={option.id}
              className="border-b border-slate-200 last:border-b-0"
            >
              <button
                type="button"
                aria-expanded={openMethod === option.id}
                onClick={() => selectMethod(option.id)}
                className="flex w-full items-center gap-3 bg-slate-50 px-4 py-3.5 text-left text-sm font-semibold text-navy-900 transition hover:bg-slate-100"
              >
                <span
                  aria-hidden
                  className={`grid size-4 shrink-0 place-items-center rounded-full border ${
                    method === option.id
                      ? "border-blue-600"
                      : "border-slate-300"
                  }`}
                >
                  {method === option.id && (
                    <span className="size-2 rounded-full bg-blue-600" />
                  )}
                </span>
                <span className="flex flex-col">
                  <span>{option.label}</span>
                  <span className="text-xs font-normal text-slate-500">
                    {option.sub}
                  </span>
                </span>
                <span className="ml-auto flex items-center gap-1.5">
                  {option.badges.map((b) => (
                    <Logo key={b} name={b} className="h-5 w-auto" />
                  ))}
                </span>
                <span aria-hidden>{openMethod === option.id ? "▲" : "▼"}</span>
              </button>

              {openMethod === option.id && (
                <div className="bg-white px-4 py-4">
                  {!option.configured ? (
                    <p className="text-sm text-slate-500">
                      {option.label} —{" "}
                      <span className="font-semibold">
                        temporarily unavailable
                      </span>
                    </p>
                  ) : option.id === "card" ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        {["visa", "mastercard", "amex", "jcb", "diners", "discover"].map(
                          (n) => (
                            <Logo key={n} name={n} className="h-5 w-auto" />
                          ),
                        )}
                      </div>
                      <p className="mt-2 text-xs text-slate-500">
                        Payment can be made by credit card. You will be
                        redirected to Xendit&apos;s secure checkout to enter
                        your card details. *The above credit cards are
                        available.
                      </p>
                      {pendingProvider === "XENDIT" ? (
                        <button
                          type="button"
                          onClick={() => void pay("card")}
                          disabled={opening}
                          className="checkout-next mt-4"
                        >
                          {opening ? "Loading…" : "Resume checkout"}
                        </button>
                      ) : (
                        <>
                          <label className="mt-4 flex items-start gap-2 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={terms}
                              onChange={(e) => setTerms(e.target.checked)}
                              className="mt-0.5 size-4 accent-blue-600"
                            />
                            <span>
                              I have read and accept the terms of use, rules of
                              flight and privacy policy
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() => void pay("card")}
                            disabled={!terms || opening}
                            className="mt-4 w-full rounded-lg bg-[#62c042] py-3 text-sm font-bold text-white transition hover:bg-[#57ad39] disabled:cursor-wait disabled:opacity-60"
                          >
                            {opening ? "Opening secure checkout…" : "Pay Now »"}
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <Logo name="paypal" className="h-6 w-auto" />
                      <p className="mt-3 text-sm text-slate-600">
                        Pay with your PayPal balance or a linked card. You will
                        be redirected to PayPal to approve the payment, then
                        returned here automatically.
                      </p>
                      <dl className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 text-sm">
                        <div className="flex justify-between font-semibold">
                          <dt>Pay with PayPal (USD)</dt>
                          <dd>{formatUsd(chargeAmountUsd)}</dd>
                        </div>
                        <p className="text-xs text-slate-500">
                          PayPal converts to your own currency at its exchange
                          rate.
                        </p>
                      </dl>
                      <button
                        type="button"
                        onClick={() => void pay("paypal")}
                        disabled={opening}
                        className="checkout-next mt-4"
                      >
                        {opening
                          ? "Loading…"
                          : pendingProvider === "PAYPAL"
                            ? "Resume checkout"
                            : "Pay with PayPal"}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="mt-3 text-xs text-slate-500">
        By proceeding, I agree to the Terms of Use and Privacy Policy.
      </p>

      {message && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {message}
        </p>
      )}

      <dl className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
        <div className="flex justify-between">
          <dt>Booking total (incl. add-ons)</dt>
          <dd>{formatUsd(totalUsd)}</dd>
        </div>
        <div className="flex justify-between font-semibold">
          <dt>Pay in IDR (card)</dt>
          <dd>{formatIdr(chargeAmountIdr)}</dd>
        </div>
      </dl>
    </section>
  );
}
