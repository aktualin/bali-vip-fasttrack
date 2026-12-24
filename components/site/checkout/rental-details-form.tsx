"use client";

import { useActionState } from "react";

import {
  saveRentalDetails,
  type CheckoutStepState,
} from "@/app/(site)/booking/[code]/actions";
import { PHONE_COUNTRY_CODES } from "@/lib/phone-codes";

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
    <form action={formAction} className="form-panel">
      <h2 className="font-display text-xl font-semibold text-navy-900">
        Booker Details
      </h2>
      <p className="mt-1 text-sm text-zinc-500">
        Fill in your contact details for confirmation & voucher.
      </p>
      <p className="mt-3 rounded-xl bg-blue-50 px-4 py-2.5 text-xs leading-5 text-blue-900">
        ⓘ Make sure your email & phone are correct — the voucher and payment
        link are sent there.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="field-label">First name :</span>
          <input
            name="contactFirstName"
            defaultValue={initial.contactFirstName}
            required
            maxLength={60}
            className="field"
          />
        </label>
        <label className="block">
          <span className="field-label">Last name :</span>
          <input
            name="contactLastName"
            defaultValue={initial.contactLastName}
            required
            maxLength={60}
            className="field"
          />
        </label>
        <label className="block">
          <span className="field-label">Email :</span>
          <input
            type="email"
            name="contactEmail"
            defaultValue={initial.contactEmail}
            required
            className="field"
          />
        </label>
        <label className="block">
          <span className="field-label">WhatsApp / phone :</span>
          <span className="flex gap-2">
            <select
              name="phoneCountryCode"
              defaultValue={initial.phoneCountryCode}
              className="field w-24"
              aria-label="Phone country code"
            >
              {PHONE_COUNTRY_CODES.map((entry) => (
                <option key={entry.code} value={entry.code}>
                  {entry.label}
                </option>
              ))}
            </select>
            <input
              name="contactPhone"
              defaultValue={initial.contactPhone}
              required
              inputMode="tel"
              maxLength={24}
              className="field"
            />
          </span>
        </label>
        <label className="block sm:col-span-2">
          <span className="field-label">Note (optional) :</span>
          <textarea
            name="notes"
            defaultValue={initial.notes}
            rows={3}
            maxLength={500}
            className="field"
          />
        </label>
      </div>

      <fieldset className="mt-5">
        <legend className="field-label">Renter :</legend>
        <div className="mt-1 flex flex-wrap gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-navy-900">
            <input
              type="radio"
              name="bookingForSelf"
              value="true"
              defaultChecked={initial.bookingForSelf}
              className="h-4 w-4 accent-blue-600"
            />
            I am the renter
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-navy-900">
            <input
              type="radio"
              name="bookingForSelf"
              value="false"
              defaultChecked={!initial.bookingForSelf}
              className="h-4 w-4 accent-blue-600"
            />
            Booking for someone else
          </label>
        </div>
      </fieldset>

      {state?.error && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600"
        >
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className="primary-action mt-6">
        {pending ? "Saving…" : "Continue to Payment"}
      </button>
    </form>
  );
}
