"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import type { XenditComponents, XenditEventMap } from "xendit-components-web";

import { backToDetails } from "@/app/(site)/booking/[code]/actions";
import { bookingPath } from "@/lib/checkout";
import { formatIdr, formatUsd } from "@/lib/format";

interface PaymentStepProps {
  bookingCode: string;
  totalUsd: number;
  /** What the card gateway (Xendit) will charge, integer IDR. */
  chargeAmountIdr: number;
  /** Xendit card checkout configured for this booking (https APP_URL + keys). */
  cardConfigured: boolean;
  /** A live PENDING card attempt exists (resume its session). */
  pendingProvider: "XENDIT" | null;
}

type Phase = "idle" | "loading" | "form" | "submitting";

/**
 * Checkout step 3 — card-only, rendered at /booking/[code]/payments.
 *
 * The guest enters their card DIRECTLY on this page: a COMPONENTS-mode Xendit
 * Payment Session (CARDS channel) is created server-side, its components_sdk_key
 * initializes the xendit-components-web SDK, and the SDK renders Xendit's
 * hosted card fields inline (card data never touches our server — PCI-safe).
 * 3DS runs in the SDK's action modal. On success the SDK fires session-complete;
 * we then settle server-side (resume) and navigate to the booking Result.
 *
 * PayPal is retired from checkout (international-card guests are the target).
 * When the gateway is not configured the page shows "temporarily unavailable".
 */
export function PaymentStep({
  bookingCode,
  totalUsd,
  chargeAmountIdr,
  cardConfigured,
  pendingProvider,
}: PaymentStepProps) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const sdkRef = useRef<XenditComponents | null>(null);
  const startedRef = useRef(false);

  const [sdkKey, setSdkKey] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>(cardConfigured ? "loading" : "idle");
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [backPending, startBackTransition] = useTransition();

  const apiUrl = "/api/bookings/" + bookingCode;
  const parentUrl = bookingPath(bookingCode);
  const hasPendingPayment = pendingProvider !== null;

  // Returning from a longer form preserves scroll; jump back to the top.
  useEffect(() => {
    const title = heading.current;
    if (title && title.getBoundingClientRect().top < 0) {
      window.scrollTo(0, 0);
      title.focus({ preventScroll: true });
    }
  }, []);

  // Settle server-side (the webhook may lag the SDK's session-complete) and
  // move to the booking Result. Navigating to the parent is always safe: paid
  // → Result; still payable → it bounces back here with a fresh quote.
  const finalize = useCallback(async () => {
    try {
      await fetch(apiUrl + "/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method: "card", amountIdr: chargeAmountIdr }),
      });
    } catch {
      // The parent page's resume/poll converges even if this call dropped.
    }
    router.replace(parentUrl);
  }, [apiUrl, chargeAmountIdr, parentUrl, router]);

  // Create (or resume) the card session and hand its SDK key to the SDK effect.
  const start = useCallback(async () => {
    setPhase("loading");
    setMessage("");
    setReady(false);
    try {
      const response = await fetch(apiUrl + "/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method: "card", amountIdr: chargeAmountIdr }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "Could not start payment.");
        setPhase("idle");
        return;
      }
      if (data.refresh) {
        router.replace(parentUrl);
        return;
      }
      if (data.sdkKey) {
        setSdkKey(data.sdkKey);
        return;
      }
      setMessage("Could not start payment.");
      setPhase("idle");
    } catch {
      setMessage("Could not connect. Please try again.");
      setPhase("idle");
    }
  }, [apiUrl, chargeAmountIdr, parentUrl, router]);

  // Auto-start on mount so the card form is ready to fill immediately.
  useEffect(() => {
    if (!cardConfigured || startedRef.current) return;
    startedRef.current = true;
    void start();
  }, [cardConfigured, start]);

  // SDK lifecycle — keyed on the session key. Dynamic import keeps the SDK out
  // of SSR; listeners are attached before any submit; cleanup aborts and
  // removes them (React Strict Mode safe via the disposed guard + ref).
  useLayoutEffect(() => {
    if (!sdkKey) return;
    let disposed = false;
    let sdk: XenditComponents | null = null;
    const removers: Array<() => void> = [];
    void (async () => {
      const { XenditComponents } = await import("xendit-components-web");
      if (disposed) return;
      const instance = new XenditComponents({ componentsSdkKey: sdkKey });
      sdk = instance;
      sdkRef.current = instance;
      const on = <K extends keyof XenditEventMap>(
        name: K,
        fn: (ev: XenditEventMap[K]) => void,
      ) => {
        instance.addEventListener(name, fn);
        removers.push(() => instance.removeEventListener(name, fn));
      };
      on("init", () => {
        const channel = instance.getActiveChannels({ filter: "CARDS" })[0];
        if (channel && mountRef.current) {
          mountRef.current.replaceChildren(
            instance.createChannelComponent(channel),
          );
          setPhase("form");
        } else {
          setMessage("Card payment is not available for this booking.");
          setPhase("idle");
        }
      });
      on("submission-ready", () => setReady(true));
      on("submission-not-ready", () => setReady(false));
      on("submission-begin", () => setPhase("submitting"));
      on("submission-end", () => setPhase("form"));
      on("session-complete", () => void finalize());
      on("session-expired-or-canceled", () => {
        setMessage("Your payment session expired. Please start again.");
        setSdkKey(null);
        setPhase("idle");
      });
      on("fatal-error", (ev) => {
        // Developer detail to the console (never shown to guests); the SDK's
        // localized user message is shown when it provides one.
        console.error("[xendit-components] fatal-error:", ev.message);
        setMessage(
          ev.userErrorMessage?.join(" ") ||
            "Payment could not be completed. Please try again.",
        );
        setSdkKey(null);
        setPhase("idle");
      });
    })();
    return () => {
      disposed = true;
      for (const remove of removers) remove();
      if (sdk) {
        try {
          sdk.abortSubmission();
        } catch {
          // submission already closed
        }
      }
      sdkRef.current = null;
    };
  }, [sdkKey, finalize]);

  // Fallback poll: a webhook may settle the booking while the guest idles.
  useEffect(() => {
    if (!sdkKey) return;
    let polls = 0;
    const timer = setInterval(async () => {
      if (++polls >= 40) {
        clearInterval(timer);
        return;
      }
      try {
        const response = await fetch(apiUrl + "/status", { cache: "no-store" });
        if (!response.ok) return;
        const status = await response.json();
        if (
          status.bookingStatus !== "PENDING" ||
          status.paymentStatus !== "PENDING"
        ) {
          clearInterval(timer);
          router.replace(parentUrl);
        }
      } catch {
        // The next poll or a manual refresh will retry.
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [sdkKey, apiUrl, parentUrl, router]);

  function handlePay() {
    setMessage("");
    const sdk = sdkRef.current;
    if (!sdk) return;
    try {
      sdk.submit();
    } catch {
      sdk.showValidationErrors();
      setMessage("Please complete your card details.");
    }
  }

  function handleBack() {
    startBackTransition(async () => {
      await backToDetails(bookingCode);
    });
  }

  const busy = phase === "loading" || phase === "submitting";

  return (
    <section className="form-panel">
      <h2
        ref={heading}
        tabIndex={-1}
        className="font-display text-xl font-semibold text-navy-900 outline-none"
      >
        Pay by Credit / Debit Card
      </h2>
      <p className="mt-1 text-sm text-navy-900/60">
        Enter your card details below — Visa, Mastercard, AMEX or JCB. You may
        be asked to verify the payment with your bank (3-D Secure).
      </p>

      {!cardConfigured ? (
        <p role="status" className="mt-5 text-sm text-amber-800">
          Card payment is temporarily unavailable. No payment has been taken.
        </p>
      ) : (
        <>
          <div
            ref={mountRef}
            className="xendit-card-mount mt-5"
            aria-live="polite"
          />
          {phase === "loading" && (
            <p className="mt-3 text-sm text-slate-500">
              Loading secure card form…
            </p>
          )}
          {phase === "idle" && message && (
            <button
              type="button"
              onClick={() => void start()}
              className="checkout-next mt-4"
            >
              Try card payment again
            </button>
          )}
        </>
      )}

      <dl className="my-5 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm">
        <div className="flex justify-between">
          <dt>Booking total (incl. add-ons)</dt>
          <dd>{formatUsd(totalUsd)}</dd>
        </div>
        <div className="flex justify-between font-semibold">
          <dt>Pay in IDR</dt>
          <dd>{formatIdr(chargeAmountIdr)}</dd>
        </div>
        <p className="text-xs text-slate-500">
          Your card is charged in IDR; your bank converts it to your own
          currency at its exchange rate.
        </p>
      </dl>

      {hasPendingPayment && phase !== "submitting" && (
        <p role="status" className="text-sm text-slate-600">
          Waiting for the payment provider to confirm. If you already paid,
          check My Booking before trying again.
        </p>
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
          disabled={backPending || busy}
          className="rounded-full border border-ivory-300 px-5 py-3 text-sm font-semibold text-navy-900 transition hover:border-blue-300 hover:text-blue-700"
        >
          {backPending ? "Loading…" : "← Back"}
        </button>
        {cardConfigured && (phase === "form" || phase === "submitting") && (
          <button
            type="button"
            onClick={handlePay}
            disabled={!ready || busy}
            className="primary-action min-w-48 flex-1 sm:flex-none"
          >
            {phase === "submitting"
              ? "Processing…"
              : `Pay ${formatIdr(chargeAmountIdr)}`}
          </button>
        )}
      </div>
      <p className="mt-3 text-center text-xs text-slate-500 sm:text-left">
        Full payment — no deposit. Card details are handled securely by Xendit.
      </p>
    </section>
  );
}
