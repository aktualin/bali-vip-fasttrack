"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useActionState } from "react";

import {
  backToAddons,
  saveBookingDetails,
  type CheckoutStepState,
} from "@/app/(site)/booking/[code]/actions";
import { PHONE_COUNTRY_CODES } from "@/lib/phone-codes";

export interface PassengerSlot {
  index: number;
  type: "ADULT" | "CHILD" | "INFANT";
  label: string;
}

export interface DetailsFormInitial {
  airportLabel: string;
  locationAddress: string;
  airline: string;
  flightNumber: string;
  /** Bali-local date "YYYY-MM-DD" of the current serviceDate. */
  serviceDate: string;
  /** Bali-local time "HH:MM" of the current serviceDate. */
  serviceTime: string;
  contactFirstName: string;
  contactLastName: string;
  contactEmail: string;
  phoneCountryCode: string;
  contactPhone: string;
  notes: string;
  bookingForSelf: boolean;
  /** Saved traveler names by slot index (pre-fill after Back navigation). */
  travelerNames: Record<number, string>;
  minAdvanceHours: number;
  showBackToAddons: boolean;
}

const initialState: CheckoutStepState = { error: null };

const inputClass = "field";

const labelClass = "field-label";

const noopSubscribe = () => () => {};

/**
 * Checkout step 2 — "Booking Form" (tondest-style): flight + contact +
 * per-traveler full name ("Name as per ID"), editable service date/time,
 * country-code phone, and the "I am the guest" / "I'm booking another
 * person" radio.
 */
export function DetailsForm({
  bookingCode,
  slots,
  initial,
}: {
  bookingCode: string;
  slots: PassengerSlot[];
  initial: DetailsFormInitial;
}) {
  const action = saveBookingDetails.bind(null, bookingCode);
  const [state, formAction, pending] = useActionState(action, initialState);
  const [backPending, startBackTransition] = useTransition();

  const [forSelf, setForSelf] = useState(initial.bookingForSelf);
  const [contactFirst, setContactFirst] = useState(initial.contactFirstName);
  const [contactLast, setContactLast] = useState(initial.contactLastName);
  // Manual edits of a traveler name win over the auto-fill.
  const [travelerOverrides, setTravelerOverrides] = useState<
    Record<number, string>
  >(() => {
    const overrides: Record<number, string> = {};
    for (const slot of slots) {
      const saved = initial.travelerNames[slot.index];
      if (saved) overrides[slot.index] = saved;
    }
    return overrides;
  });

  // Current time must not be read during render (cacheComponents prerender):
  // same useSyncExternalStore pattern as booking-panel.tsx.
  const minDateValue = useSyncExternalStore(
    noopSubscribe,
    () =>
      new Date(
        Date.now() + initial.minAdvanceHours * 60 * 60 * 1000 + 8 * 3600000,
      )
        .toISOString()
        .slice(0, 10),
    () => undefined,
  );

  // "I am the guest": Traveler-1 auto-fills from the contact name until the
  // guest edits it.
  const autoName = `${contactFirst} ${contactLast}`.trim();
  const firstSlot = slots[0];
  const firstSlotValue =
    travelerOverrides[firstSlot?.index ?? 0] ?? (forSelf ? autoName : "");

  function travelerValue(index: number): string {
    if (firstSlot && index === firstSlot.index) return firstSlotValue;
    return travelerOverrides[index] ?? "";
  }

  function handleBack() {
    startBackTransition(async () => {
      await backToAddons(bookingCode);
    });
  }

  return (
    <form action={formAction} className="space-y-5">
      <section className="form-panel">
        <h2 className="font-display text-xl font-semibold text-navy-900">
          Your Booking
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          Fill in your details and review your booking.
        </p>

        <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Other Details
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Airport</span>
            <input
              name="airport"
              value={initial.airportLabel}
              readOnly
              className={`${inputClass} bg-slate-50 text-slate-500`}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Location / Address (optional)</span>
            <input
              name="locationAddress"
              defaultValue={initial.locationAddress}
              placeholder="Hotel / destination"
              maxLength={200}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Airline (Departure)</span>
            <input
              name="airline"
              required
              defaultValue={initial.airline}
              placeholder="Input airline"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Flight Code (Departure)</span>
            <input
              name="flightNumber"
              required
              defaultValue={initial.flightNumber}
              placeholder="code"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Date</span>
            <input
              type="date"
              name="serviceDate"
              required
              defaultValue={initial.serviceDate}
              min={minDateValue}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Time</span>
            <input
              type="time"
              name="serviceTime"
              required
              defaultValue={initial.serviceTime}
              className={inputClass}
            />
          </label>
        </div>

        <h3 className="mt-7 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Contact
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>First Name</span>
            <input
              name="contactFirstName"
              required
              value={contactFirst}
              onChange={(event) => setContactFirst(event.target.value)}
              autoComplete="given-name"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Last Name</span>
            <input
              name="contactLastName"
              required
              value={contactLast}
              onChange={(event) => setContactLast(event.target.value)}
              autoComplete="family-name"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Email</span>
            <input
              name="contactEmail"
              type="email"
              required
              defaultValue={initial.contactEmail}
              autoComplete="email"
              className={inputClass}
            />
          </label>
          <div className="block">
            <span className={labelClass}>Phone</span>
            <div className="mt-1 flex gap-2">
              <select
                name="phoneCountryCode"
                defaultValue={initial.phoneCountryCode}
                className="field w-28 shrink-0"
                aria-label="Phone country code"
              >
                {PHONE_COUNTRY_CODES.map((entry) => (
                  <option key={entry.label} value={entry.code}>
                    {entry.label}
                  </option>
                ))}
              </select>
              <input
                name="contactPhone"
                type="tel"
                required
                defaultValue={initial.contactPhone}
                placeholder="8123456789"
                autoComplete="tel-national"
                className="field min-w-0 flex-1"
              />
            </div>
          </div>
          <label className="block sm:col-span-2">
            <span className={labelClass}>Notes (optional)</span>
            <textarea
              name="notes"
              rows={3}
              defaultValue={initial.notes}
              placeholder="Special requests / extra info…"
              className={inputClass}
            />
          </label>
        </div>

        <fieldset className="mt-5 flex flex-wrap gap-5">
          <legend className="sr-only">Who is traveling?</legend>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-navy-900">
            <input
              type="radio"
              name="bookingForSelf"
              value="true"
              checked={forSelf}
              onChange={() => setForSelf(true)}
              className="h-4 w-4 accent-blue-600"
            />
            I am the guest
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-navy-900">
            <input
              type="radio"
              name="bookingForSelf"
              value="false"
              checked={!forSelf}
              onChange={() => setForSelf(false)}
              className="h-4 w-4 accent-blue-600"
            />
            I&rsquo;m booking another person
          </label>
        </fieldset>
      </section>

      <section className="form-panel">
        <h2 className="font-display text-xl font-semibold text-navy-900">
          Traveler Details
        </h2>
        <div className="mt-5 space-y-5">
          {slots.map((slot) => (
            <fieldset key={slot.index} className="min-w-0">
              <legend className="mb-2 text-sm font-semibold text-blue-600">
                Traveler-{slot.index + 1}
                <span className="ml-2 text-xs font-normal text-slate-500">
                  {slot.label}
                </span>
              </legend>
              <input
                type="hidden"
                name={`pax-${slot.index}-type`}
                value={slot.type}
              />
              <label className="block">
                <span className={labelClass}>Full Name</span>
                <input
                  name={`pax-${slot.index}-name`}
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Name as per ID"
                  value={travelerValue(slot.index)}
                  onChange={(event) =>
                    setTravelerOverrides((current) => ({
                      ...current,
                      [slot.index]: event.target.value,
                    }))
                  }
                  autoComplete={
                    slot.index === 0 && forSelf ? "name" : `section-pax${slot.index} name`
                  }
                  className={inputClass}
                />
              </label>
            </fieldset>
          ))}
        </div>
      </section>

      {state.error && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600"
        >
          {state.error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {initial.showBackToAddons && (
          <button
            type="button"
            onClick={handleBack}
            disabled={backPending}
            className="rounded-full border border-ivory-300 px-5 py-3 text-sm font-semibold text-navy-900 transition hover:border-blue-300 hover:text-blue-700"
          >
            {backPending ? "Loading…" : "← Back to Additional Service"}
          </button>
        )}
        <button
          type="submit"
          disabled={pending}
          className="primary-action sm:w-auto"
        >
          {pending ? "Saving…" : "Continue to Payment"}
        </button>
      </div>
    </form>
  );
}
