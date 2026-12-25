"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { XenditComponents, XenditEventMap } from "xendit-components-web";
import { ChevronDown, Clock as ClockIcon } from "lucide-react";

import { bookingPath } from "@/lib/checkout";
import { formatIdr, formatUsd } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";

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
type Phase = "idle" | "loading" | "form" | "submitting";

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
  // Brand logos are static SVGs; unoptimized passthrough (no raster resizing).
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
 * Credit Card (Xendit embedded COMPONENTS, card fields inline) and PayPal
 * (Orders v2 approval redirect). The guest has 5 minutes (deadlineAt) to pay;
 * past it the page locks and the server cancels the live gateway session.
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
  const mountRef = useRef<HTMLDivElement>(null);
  const sdkRef = useRef<XenditComponents | null>(null);
  const startedRef = useRef(false);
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
  const [sdkKey, setSdkKey] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [ready, setReady] = useState(false);
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState("");
  const [terms, setTerms] = useState(false);
  const [billing, setBilling] = useState({
    address: "",
    city: "",
    postalCode: "",
    country: "ID",
  });

  const apiUrl = "/api/bookings/" + bookingCode;
  const parentUrl = bookingPath(bookingCode);
  const deadline = deadlineAt ? Date.parse(deadlineAt) : null;
  const now = useSyncExternalStore(tickSubscribe, nowSnapshot, serverNow);
  const remaining = deadline !== null && now !== undefined ? deadline - now : null;
  const expired = remaining !== null && remaining <= 0;

  const finalize = useCallback(async () => {
    try {
      await fetch(apiUrl + "/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method: "card", amountIdr: chargeAmountIdr }),
      });
    } catch {
      // parent resume/poll converges
    }
    router.replace(parentUrl);
  }, [apiUrl, chargeAmountIdr, parentUrl, router]);

  const startCard = useCallback(async () => {
    setPhase("loading");
    setMessage("");
    setReady(false);
    try {
      const res = await fetch(apiUrl + "/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: "card",
          amountIdr: chargeAmountIdr,
          billingAddress: billing,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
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
  }, [apiUrl, chargeAmountIdr, parentUrl, router, billing]);

  // Auto-open the card form on mount when card is the initial method.
  useEffect(() => {
    if (initialMethod !== "card" || !cardConfigured || expired) return;
    if (startedRef.current) return;
    startedRef.current = true;
    void startCard();
  }, [initialMethod, cardConfigured, expired, startCard]);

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

  // Xendit SDK lifecycle for the embedded card form.
  useLayoutEffect(() => {
    if (!sdkKey || expired) return;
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
          // already closed
        }
      }
      sdkRef.current = null;
    };
  }, [sdkKey, expired, finalize]);

  // Fallback poll: webhook may settle while the guest idles.
  useEffect(() => {
    if (!sdkKey && pendingProvider === null) return;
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
  }, [sdkKey, pendingProvider, apiUrl, parentUrl, router]);

  function selectMethod(m: Method) {
    setMethod(m);
    setOpenMethod(openMethod === m ? null : m);
    setMessage("");
    if (m === "card") {
      if (cardConfigured && !expired && !sdkKey) void startCard();
    } else {
      setSdkKey(null);
      setPhase("idle");
    }
  }

  function payCard() {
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

  async function payPaypal() {
    setOpening(true);
    setMessage("");
    try {
      const res = await fetch(apiUrl + "/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: "paypal",
          amountUsdCents: Math.round(chargeAmountUsd * 100),
        }),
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

  const busy = phase === "loading" || phase === "submitting" || opening;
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
      <h2 className="text-2xl font-semibold tracking-tight">Payment</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Select a payment method and complete your payment within the time
        limit.
      </p>

      {remaining !== null && (
        <div
          className={`mt-4 flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold ring-1 ${
            expired
              ? "bg-red-50 text-red-700 ring-red-200"
              : "bg-amber-50 text-amber-800 ring-amber-200"
          }`}
          role="status"
        >
          <span className="flex items-center gap-2">
            <ClockIcon aria-hidden className="size-4" />
            {expired ? "Payment time expired" : "Remaining payment time"}
          </span>
          <span className="font-mono text-base tabular-nums">
            {now === undefined ? "--:--" : mmss(remaining)}
          </span>
        </div>
      )}

      {expired ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          The 5-minute payment window has closed. This order can no longer be
          paid. You can cancel it below or create a new booking.
        </p>
      ) : (
        <Card className="mt-5 gap-0 overflow-hidden py-0">
          {/* Native button disclosure (NOT a Radix accordion): the Xendit
              channel component mounts into .xendit-card-mount asynchronously
              after the SDK "init" event, so the panel must not sit inside a
              height-animated container. Only the visual language matches
              ui/accordion rows; the open/close state machine is unchanged. */}
          {methods.map((option) => (
            <div key={option.id} className="border-b last:border-b-0">
              <button
                type="button"
                aria-expanded={openMethod === option.id}
                onClick={() => selectMethod(option.id)}
                className="group flex w-full items-center gap-3 bg-muted/50 px-4 py-3.5 text-left text-sm font-semibold transition-colors hover:bg-muted"
              >
                <span
                  aria-hidden
                  className={`grid size-4 shrink-0 place-items-center rounded-full border ${
                    method === option.id
                      ? "border-primary"
                      : "border-input"
                  }`}
                >
                  {method === option.id && (
                    <span className="size-2 rounded-full bg-primary" />
                  )}
                </span>
                <span className="flex flex-col">
                  <span>{option.label}</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {option.sub}
                  </span>
                </span>
                <span className="ml-auto flex items-center gap-1.5">
                  {option.badges.map((b) => (
                    <Logo key={b} name={b} className="h-5 w-auto" />
                  ))}
                </span>
                <ChevronDown
                  aria-hidden
                  className={`size-4 shrink-0 text-muted-foreground transition-transform ${
                    openMethod === option.id ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openMethod === option.id && (
                <div className="bg-card px-4 py-4">
                  {!option.configured ? (
                    <p className="text-sm text-muted-foreground">
                      {option.label} —{" "}
                      <span className="font-semibold">
                        temporarily unavailable
                      </span>
                    </p>
                  ) : option.id === "card" ? (
                    <>
                      <div ref={mountRef} className="xendit-card-mount" />
                      {phase === "loading" && (
                        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                          <Spinner className="size-4" />
                          Loading secure card form…
                        </p>
                      )}
                      <fieldset className="mt-4">
                        <legend className="text-sm font-semibold">
                          Billing address
                        </legend>
                        <div className="mt-2 grid gap-3 sm:grid-cols-2">
                          <Input
                            className="sm:col-span-2"
                            placeholder="Street address"
                            value={billing.address}
                            onChange={(e) =>
                              setBilling({ ...billing, address: e.target.value })
                            }
                          />
                          <Input
                            placeholder="City"
                            value={billing.city}
                            onChange={(e) =>
                              setBilling({ ...billing, city: e.target.value })
                            }
                          />
                          <Input
                            placeholder="Postal code"
                            value={billing.postalCode}
                            onChange={(e) =>
                              setBilling({
                                ...billing,
                                postalCode: e.target.value,
                              })
                            }
                          />
                          <NativeSelect
                            className="w-full sm:col-span-2"
                            value={billing.country}
                            onChange={(e) =>
                              setBilling({ ...billing, country: e.target.value })
                            }
                          >
                            <option value="ID">Indonesia</option>
                            <option value="US">United States</option>
                            <option value="GB">United Kingdom</option>
                            <option value="AU">Australia</option>
                            <option value="SG">Singapore</option>
                            <option value="JP">Japan</option>
                            <option value="DE">Germany</option>
                            <option value="FR">France</option>
                            <option value="NL">Netherlands</option>
                            <option value="OTHER">Other</option>
                          </NativeSelect>
                        </div>
                      </fieldset>
                      {/* Native checkbox (not ui/Checkbox): it gates Pay Now via
                          the same `terms` state; kept as a plain form control so
                          the label-click toggle behavior is byte-for-byte. */}
                      <label className="mt-4 flex cursor-pointer items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={terms}
                          onChange={(e) => setTerms(e.target.checked)}
                          className="mt-0.5 size-4 accent-primary"
                        />
                        <span>
                          I have read and accept the terms of use, rules of
                          flight and privacy policy
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={payCard}
                        disabled={!ready || !terms || busy}
                        className="mt-4 w-full rounded-lg bg-[#62c042] py-3 text-sm font-bold text-white transition hover:bg-[#57ad39] disabled:cursor-wait disabled:opacity-60"
                      >
                        {phase === "submitting" ? "Processing…" : "Pay Now »"}
                      </button>
                    </>
                  ) : (
                    <>
                      <Logo name="paypal" className="h-6 w-auto" />
                      <p className="mt-3 text-sm text-muted-foreground">
                        Pay with your PayPal balance or a linked card. You will
                        be redirected to PayPal to approve the payment, then
                        returned here automatically.
                      </p>
                      <dl className="mt-3 space-y-2 rounded-xl bg-muted/60 p-3 text-sm ring-1 ring-foreground/10">
                        <div className="flex justify-between font-semibold">
                          <dt>Pay with PayPal (USD)</dt>
                          <dd>{formatUsd(chargeAmountUsd)}</dd>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          PayPal converts to your own currency at its exchange
                          rate.
                        </p>
                      </dl>
                      <Button
                        type="button"
                        onClick={() => void payPaypal()}
                        disabled={busy}
                        className="mt-4 w-full"
                      >
                        {opening ? "Opening PayPal…" : "Pay with PayPal"}
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </Card>
      )}

      <p className="mt-3 text-xs text-muted-foreground">
        By proceeding, I agree to the Terms of Use and Privacy Policy.
      </p>

      {message && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {message}
        </p>
      )}

      <dl className="mt-4 space-y-2 rounded-xl bg-muted/60 p-4 text-sm ring-1 ring-foreground/10">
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
