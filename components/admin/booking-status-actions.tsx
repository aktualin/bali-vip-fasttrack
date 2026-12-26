"use client";

import { useState, useTransition, type ComponentProps } from "react";
import { TriangleAlert } from "lucide-react";

import { setBookingStatus } from "@/app/admin/(panel)/bookings/actions";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { BookingStatus } from "@/lib/generated/prisma/enums";

/* shadcn Button variant per transition (image-1 palette). CANCELLED is the
 * destructive one and gets an AlertDialog instead of the old window.confirm. */
const BUTTON_VARIANTS: Partial<
  Record<BookingStatus, NonNullable<ComponentProps<typeof Button>["variant"]>>
> = {
  PAYMENT_PAID: "secondary",
  CONFIRMED: "default",
  COMPLETED: "outline",
  CANCELLED: "destructive",
};

function transitionLabel(status: BookingStatus, hasVoucher: boolean) {
  return status === "CONFIRMED" && !hasVoucher
    ? "Confirm & issue voucher"
    : `Mark ${status.replace("_", " ").toLowerCase()}`;
}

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
        {allowed.map((status) =>
          status === "CANCELLED" ? (
            <AlertDialog key={status}>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={pending}
                >
                  {transitionLabel(status, hasVoucher)}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogMedia>
                    <TriangleAlert className="text-destructive" />
                  </AlertDialogMedia>
                  <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
                  <AlertDialogDescription>
                    The booking will be marked cancelled. This is for the
                    operator to record — double-check before continuing.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep booking</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() => run(() => setBookingStatus(bookingId, status))}
                  >
                    Cancel booking
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : (
            <Button
              key={status}
              variant={BUTTON_VARIANTS[status] ?? "outline"}
              size="sm"
              disabled={pending}
              onClick={() => run(() => setBookingStatus(bookingId, status))}
            >
              {transitionLabel(status, hasVoucher)}
            </Button>
          ),
        )}
        {!hasVoucher &&
          !allowed.includes("CONFIRMED") && (
            <span className="self-center text-xs text-muted-foreground">
              No status transitions available.
            </span>
          )}
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
