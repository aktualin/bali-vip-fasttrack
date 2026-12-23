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

const inputClass =
  "mt-1 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm focus:border-sky-600 focus:outline-none";

const labelClass =
  "block text-xs font-semibold uppercase tracking-wide text-zinc-500";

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
    <form action={formAction} className="space-y-8">
      <section>
        <h2 className="text-lg font-bold text-zinc-950">Passengers</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Names must match the travel documents exactly.
        </p>
        <div className="mt-4 space-y-4">
          {slots.map((slot) => (
            <fieldset
              key={slot.index}
              className="rounded-xl border border-zinc-200 p-4"
            >
              <legend className="px-1 text-xs font-bold uppercase tracking-wide text-sky-600">
                {slot.label}
              </legend>
              <input type="hidden" name={`pax-${slot.index}-type`} value={slot.type} />
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className={labelClass}>First name *</span>
                  <input
                    name={`pax-${slot.index}-first`}
                    required
                    autoComplete="given-name"
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Last name *</span>
                  <input
                    name={`pax-${slot.index}-last`}
                    required
                    autoComplete="family-name"
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Passport (optional)</span>
                  <input name={`pax-${slot.index}-passport`} className={inputClass} />
                </label>
              </div>
            </fieldset>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold text-zinc-950">Flight details</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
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

      <section>
        <h2 className="text-lg font-bold text-zinc-950">Contact</h2>
        <p className="mt-1 text-sm text-zinc-500">
          We send the booking confirmation and voucher here.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="block">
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
            <span className={labelClass}>WhatsApp / phone *</span>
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
        <label className="mt-3 block">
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
        className="w-full rounded-xl bg-sky-600 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60 sm:w-auto sm:px-10"
      >
        {pending ? "Saving…" : "Continue to Payment"}
      </button>
    </form>
  );
}
