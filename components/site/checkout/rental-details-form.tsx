"use client";

import { useActionState } from "react";
import { Info } from "lucide-react";

import {
  saveRentalDetails,
  type CheckoutStepState,
} from "@/app/(site)/booking/[code]/actions";
import { PHONE_COUNTRY_CODES } from "@/lib/phone-codes";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

export interface RentalDetailsInitial {
  contactFirstName: string;
  contactLastName: string;
  contactEmail: string;
  phoneCountryCode: string;
  contactPhone: string;
  notes: string;
  bookingForSelf: boolean;
}

/**
 * Checkout step 2 for car-rental bookings (tondest-style "Booker Details"):
 * contact details plus "I am the renter" / "Booking for someone else".
 * No flight or passenger rows — the rental period lives in the sidebar.
 * All controls are NATIVE inputs/selects/radios (saveRentalDetails parses the
 * form by field name); only their classNames are shadcn.
 */
export function RentalDetailsForm({
  bookingCode,
  initial,
}: {
  bookingCode: string;
  initial: RentalDetailsInitial;
}) {
  const [state, formAction, pending] = useActionState<
    CheckoutStepState,
    FormData
  >(saveRentalDetails.bind(null, bookingCode), { error: null });

  return (
    <form action={formAction}>
      <Card className="gap-0 py-0">
        <CardHeader>
          <CardTitle className="text-lg">Booker Details</CardTitle>
          <p className="text-sm text-muted-foreground">
            Fill in your contact details for confirmation &amp; voucher.
          </p>
          <p className="mt-1 flex items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-xs leading-5">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            Make sure your email &amp; phone are correct — the voucher and
            payment link are sent there.
          </p>
        </CardHeader>

        <CardContent className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="text-sm font-medium leading-4">First name :</span>
              <Input
                name="contactFirstName"
                defaultValue={initial.contactFirstName}
                required
                maxLength={60}
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-sm font-medium leading-4">Last name :</span>
              <Input
                name="contactLastName"
                defaultValue={initial.contactLastName}
                required
                maxLength={60}
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-sm font-medium leading-4">Email :</span>
              <Input
                type="email"
                name="contactEmail"
                defaultValue={initial.contactEmail}
                required
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-sm font-medium leading-4">
                WhatsApp / phone :
              </span>
              <span className="flex gap-2">
                <NativeSelect
                  name="phoneCountryCode"
                  defaultValue={initial.phoneCountryCode}
                  className="w-27 shrink-0"
                  aria-label="Phone country code"
                >
                  {PHONE_COUNTRY_CODES.map((entry) => (
                    <option key={entry.code} value={entry.code}>
                      {entry.label}
                    </option>
                  ))}
                </NativeSelect>
                <Input
                  name="contactPhone"
                  defaultValue={initial.contactPhone}
                  required
                  inputMode="tel"
                  maxLength={24}
                  className="min-w-0 flex-1"
                />
              </span>
            </label>
            <label className="grid gap-1.5 sm:col-span-2">
              <span className="text-sm font-medium leading-4">
                Note (optional) :
              </span>
              <Textarea
                name="notes"
                defaultValue={initial.notes}
                rows={3}
                maxLength={500}
              />
            </label>
          </div>

          <fieldset className="mt-5">
            <legend className="text-sm font-medium leading-4">Renter :</legend>
            <div className="mt-2 flex flex-wrap gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                <input
                  type="radio"
                  name="bookingForSelf"
                  value="true"
                  defaultChecked={initial.bookingForSelf}
                  className="size-4 accent-primary"
                />
                I am the renter
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                <input
                  type="radio"
                  name="bookingForSelf"
                  value="false"
                  defaultChecked={!initial.bookingForSelf}
                  className="size-4 accent-primary"
                />
                Booking for someone else
              </label>
            </div>
          </fieldset>

          {state?.error && (
            <p
              role="alert"
              className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {state.error}
            </p>
          )}
        </CardContent>

        <CardFooter>
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Saving…" : "Continue to Payment"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
