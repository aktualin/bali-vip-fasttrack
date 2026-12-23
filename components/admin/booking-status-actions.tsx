"use client";

import { useState, useTransition } from "react";

import { setBookingStatus } from "@/app/admin/(panel)/bookings/actions";
import type { BookingStatus } from "@/lib/generated/prisma/enums";

const BUTTON_STYLES: Partial<Record<BookingStatus, string>> = {
  PAYMENT_PAID:
    "bg-sky-600 text-white hover:bg-sky-700",
  CONFIRMED:
    "bg-emerald-600 text-white hover:bg-emerald-700",
  COMPLETED: "bg-zinc-800 text-white hover:bg-zinc-700",
  CANCELLED:
    "border border-red-300 text-red-600 hover:bg-red-50",
};

export function BookingStatusActions({
  bookingId,
  allowed,
  hasVoucher,
}: {
  bookingId: string;
  allowed: BookingStatus[];
  hasVoucher: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<{ error: string | null }>) {
    startTransition(async () => {
      setError(null);
      const result = await action();
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {allowed.map((status) => (
          <button
            key={status}
            type="button"
            disabled={pending}
            onClick={() => {
              if (
                status === "CANCELLED" &&
                !window.confirm("Cancel this booking?")
              ) {
                return;
              }
              run(() => setBookingStatus(bookingId, status));
            }}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${
              BUTTON_STYLES[status] ??
              "border border-zinc-300 text-zinc-700 hover:bg-zinc-100"
            }`}
          >
            {status === "CONFIRMED" && !hasVoucher
              ? "Confirm & issue voucher"
              : `Mark ${status.replace("_", " ").toLowerCase()}`}
          </button>
        ))}
        {!hasVoucher &&
          !allowed.includes("CONFIRMED") && (
            <span className="self-center text-xs text-zinc-400">
              No status transitions available.
            </span>
          )}
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
