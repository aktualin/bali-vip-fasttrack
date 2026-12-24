"use client";

import { useActionState } from "react";

import {
  saveBookingDetails,
  type DetailsState,
} from "@/app/(site)/booking/[code]/actions";

export interface PassengerSlot {
  index: number;
  type: "ADULT" | "CHILD" | "INFANT";
  label: string;
}

const initialState: DetailsState = { error: null };

const inputClass = "field";

const labelClass = "field-label";

export function DetailsForm({
  bookingCode,
  slots,
}: {
  bookingCode: string;
  slots: PassengerSlot[];
}) {
  const action = saveBookingDetails.bind(null, bookingCode);
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="space-y-5">
      <section className="form-panel">
        <h2 className="font-display text-xl font-semibold text-navy-900">
          Passengers
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          Names must match the travel documents exactly.
        </p>
        <div className="mt-5 space-y-6">
          {slots.map((slot) => (
            <fieldset key={slot.index} className="min-w-0">
              <legend className="mb-3 text-sm font-semibold text-blue-600">
                {slot.label}
              </legend>
              <input
                type="hidden"
                name={`pax-${slot.index}-type`}
                value={slot.type}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={labelClass}>First name *</span>
                  <input
                    name={`pax-${slot.index}-first`}
                    required
                    autoComplete={`section-pax${slot.index} given-name`}
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Last name *</span>
                  <input
                    name={`pax-${slot.index}-last`}
                    required
                    autoComplete={`section-pax${slot.index} family-name`}
                    className={inputClass}
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className={labelClass}>Passport (optional)</span>
                  <input
                    name={`pax-${slot.index}-passport`}
                    className={inputClass}
                  />
                </label>
              </div>
            </fieldset>
          ))}
        </div>
      </section>

      <section className="form-panel">
        <h2 className="font-display text-xl font-semibold text-navy-900">
          Flight details
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Airline *</span>
            <input
              name="airline"
              required
              placeholder="e.g. Garuda Indonesia"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Flight number *</span>
            <input
              name="flightNumber"
              required
              placeholder="e.g. GA 405"
              className={inputClass}
            />
          </label>
        </div>
      </section>

      <section className="form-panel">
        <h2 className="font-display text-xl font-semibold text-navy-900">
          Contact
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          We’ll use these details to contact you about your booking.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className={labelClass}>Full name *</span>
            <input
              name="contactName"
              required
              autoComplete="name"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Email *</span>
            <input
              name="contactEmail"
              type="email"
              required
              autoComplete="email"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Phone *</span>
            <input
              name="contactPhone"
              type="tel"
              required
              autoComplete="tel"
              placeholder="+62 812 3456 7890"
              className={inputClass}
            />
          </label>
        </div>
        <label className="mt-4 block">
          <span className={labelClass}>Notes (optional)</span>
          <textarea
            name="notes"
            rows={3}
            placeholder="Anything our team should know?"
            className={inputClass}
          />
        </label>
      </section>

      {state.error && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600"
        >
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="primary-action w-full sm:w-auto"
      >
        {pending ? "Saving…" : "Continue to Payment"}
      </button>
    </form>
  );
}
