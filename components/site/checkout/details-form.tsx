"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useActionState, type ReactNode } from "react";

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
  isAirport: boolean;
  requirePickup: boolean;
  arrival: boolean;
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
  summaryPanel,
}: {
  bookingCode: string;
  summaryPanel: ReactNode;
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
      window.scrollTo(0, 0);
    });
  }

  return (
    <form action={formAction} className="checkout-grid">
      <div className="min-w-0">
        <h1>Your Booking</h1>
        <p className="checkout-caption">
          Fill in your details and review your booking.
        </p>
        <h2>Other Details</h2>
        <section className="checkout-card mt-2 grid gap-3 p-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>
              {initial.isAirport ? "Airport" : "Service area"}
            </span>
            <input
              name="airport"
              value={initial.airportLabel}
              readOnly
              className={`${inputClass} bg-slate-50 text-slate-500`}
            />
          </label>
          <label className="block">
            <span className={labelClass}>
              {initial.requirePickup
                ? "Pickup address"
                : "Location / Address (optional)"}
            </span>
            <input
              name="locationAddress"
              required={initial.requirePickup}
              defaultValue={initial.locationAddress}
              placeholder="Hotel / destination"
              maxLength={200}
              className={inputClass}
            />
          </label>
          {initial.isAirport && (
            <>
              <label className="block">
                <span className={labelClass}>
                  Airline ({initial.arrival ? "Arrival" : "Departure"})
                </span>
                <input
                  name="airline"
                  minLength={2}
                  maxLength={80}
                  required
                  defaultValue={initial.airline}
                  placeholder="Input airline"
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>
                  Flight Code ({initial.arrival ? "Arrival" : "Departure"})
                </span>
                <input
                  name="flightNumber"
                  minLength={2}
                  required
                  defaultValue={initial.flightNumber}
                  placeholder="code"
                  maxLength={12}
                  className={inputClass}
                />
              </label>
            </>
          )}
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
        </section>

        <h2 className="mt-4">Contact</h2>
        <section className="checkout-card mt-2 grid gap-3 p-4 sm:grid-cols-2">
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
              placeholder="last name"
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
                className="field shrink-0"
                style={{ width: "6.75rem" }}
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
                aria-label="Phone"
                type="tel"
                minLength={6}
                maxLength={24}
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
              maxLength={500}
              rows={3}
              defaultValue={initial.notes}
              placeholder="Special requests / extra info…"
              className={inputClass}
            />
          </label>
          <fieldset className="flex flex-wrap gap-5 rounded-lg bg-cyan-50 p-4 sm:col-span-2">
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

        <h2 className="mt-4">Traveler Details</h2>
        <section className="checkout-card mt-2 space-y-5 p-4 pb-10">
          {slots.map((slot) => (
            <fieldset key={slot.index} className="min-w-0">
              <legend className="mb-2 font-bold">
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
                    slot.index === 0 && forSelf
                      ? "name"
                      : `section-pax${slot.index} name`
                  }
                  className={inputClass}
                />
              </label>
            </fieldset>
          ))}
        </section>

        <div className="flex flex-wrap items-center gap-3">
          {initial.showBackToAddons && (
            <button
              type="button"
              onClick={handleBack}
              disabled={backPending}
              className="mt-3 text-[13px] font-semibold text-slate-500 hover:text-blue-700"
            >
              {backPending ? "Loading…" : "← Back to Additional Service"}
            </button>
          )}
        </div>
      </div>
      <fieldset
        disabled={pending || backPending}
        className="min-w-0 lg:sticky lg:top-6"
      >
        {summaryPanel}
        {pending && <p role="status">Saving…</p>}
        {state.error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {state.error}
          </p>
        )}
      </fieldset>
    </form>
  );
}
