"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useActionState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

import {
  backToAddons,
  saveBookingDetails,
  type CheckoutStepState,
} from "@/app/(site)/booking/[code]/actions";
import { PHONE_COUNTRY_CODES } from "@/lib/phone-codes";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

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

/** Label-text class matching ui/Label, applied to the native <label> so the
 *  implicit label→control association (and form semantics) is untouched. */
const labelClass = "text-sm font-medium leading-4";

const noopSubscribe = () => () => {};

/**
 * Checkout step 2 — "Booking Form" (tondest-style): flight + contact +
 * per-traveler full name ("Name as per ID"), editable service date/time,
 * country-code phone, and the "I am the guest" / "I'm booking another
 * person" radio. All controls are NATIVE inputs/selects/radios (the server
 * action parses the form by field name); only their classNames are shadcn.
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
    <form action={formAction} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">Your Booking</h1>
        <p className="mt-1 mb-5 text-sm text-muted-foreground">
          Fill in your details and review your booking.
        </p>
        <h2 className="text-base font-semibold">Other Details</h2>
        <Card className="mt-2 grid gap-3 p-4 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <span className={labelClass}>
              {initial.isAirport ? "Airport" : "Service area"}
            </span>
            <Input
              name="airport"
              value={initial.airportLabel}
              readOnly
              className="bg-muted/60 text-muted-foreground"
            />
          </label>
          <label className="grid gap-1.5">
            <span className={labelClass}>
              {initial.requirePickup
                ? "Pickup address"
                : "Location / Address (optional)"}
            </span>
            <Input
              name="locationAddress"
              required={initial.requirePickup}
              defaultValue={initial.locationAddress}
              placeholder="Hotel / destination"
              maxLength={200}
            />
          </label>
          {initial.isAirport && (
            <>
              <label className="grid gap-1.5">
                <span className={labelClass}>
                  Airline ({initial.arrival ? "Arrival" : "Departure"})
                </span>
                <Input
                  name="airline"
                  minLength={2}
                  maxLength={80}
                  required
                  defaultValue={initial.airline}
                  placeholder="Input airline"
                />
              </label>
              <label className="grid gap-1.5">
                <span className={labelClass}>
                  Flight Code ({initial.arrival ? "Arrival" : "Departure"})
                </span>
                <Input
                  name="flightNumber"
                  minLength={2}
                  required
                  defaultValue={initial.flightNumber}
                  placeholder="code"
                  maxLength={12}
                />
              </label>
            </>
          )}
          <label className="grid gap-1.5">
            <span className={labelClass}>Date</span>
            <Input
              type="date"
              name="serviceDate"
              required
              defaultValue={initial.serviceDate}
              min={minDateValue}
            />
          </label>
          <label className="grid gap-1.5">
            <span className={labelClass}>Time</span>
            <Input
              type="time"
              name="serviceTime"
              required
              defaultValue={initial.serviceTime}
            />
          </label>
        </Card>

        <h2 className="mt-6 text-base font-semibold">Contact</h2>
        <Card className="mt-2 grid gap-3 p-4 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <span className={labelClass}>First Name</span>
            <Input
              name="contactFirstName"
              required
              value={contactFirst}
              onChange={(event) => setContactFirst(event.target.value)}
              autoComplete="given-name"
            />
          </label>
          <label className="grid gap-1.5">
            <span className={labelClass}>Last Name</span>
            <Input
              name="contactLastName"
              placeholder="last name"
              required
              value={contactLast}
              onChange={(event) => setContactLast(event.target.value)}
              autoComplete="family-name"
            />
          </label>
          <label className="grid gap-1.5">
            <span className={labelClass}>Email</span>
            <Input
              name="contactEmail"
              type="email"
              required
              defaultValue={initial.contactEmail}
              autoComplete="email"
            />
          </label>
          <div className="grid gap-1.5">
            <span className={labelClass}>Phone</span>
            <div className="flex gap-2">
              <NativeSelect
                name="phoneCountryCode"
                defaultValue={initial.phoneCountryCode}
                className="w-27 shrink-0"
                aria-label="Phone country code"
              >
                {PHONE_COUNTRY_CODES.map((entry) => (
                  <option key={entry.label} value={entry.code}>
                    {entry.label}
                  </option>
                ))}
              </NativeSelect>
              <Input
                name="contactPhone"
                aria-label="Phone"
                type="tel"
                minLength={6}
                maxLength={24}
                required
                defaultValue={initial.contactPhone}
                placeholder="8123456789"
                autoComplete="tel-national"
                className="min-w-0 flex-1"
              />
            </div>
          </div>
          <label className="grid gap-1.5 sm:col-span-2">
            <span className={labelClass}>Notes (optional)</span>
            <Textarea
              name="notes"
              maxLength={500}
              rows={3}
              defaultValue={initial.notes}
              placeholder="Special requests / extra info…"
            />
          </label>
          <fieldset className="flex flex-wrap gap-5 rounded-lg bg-muted p-4 sm:col-span-2">
            <legend className="sr-only">Who is traveling?</legend>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name="bookingForSelf"
                value="true"
                checked={forSelf}
                onChange={() => setForSelf(true)}
                className="size-4 accent-primary"
              />
              I am the guest
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name="bookingForSelf"
                value="false"
                checked={!forSelf}
                onChange={() => setForSelf(false)}
                className="size-4 accent-primary"
              />
              I&rsquo;m booking another person
            </label>
          </fieldset>
        </Card>

        <h2 className="mt-6 text-base font-semibold">Traveler Details</h2>
        <Card className="mt-2 space-y-5 p-4 pb-10">
          {slots.map((slot) => (
            <fieldset key={slot.index} className="min-w-0">
              <legend className="mb-2 flex items-baseline gap-2 font-semibold">
                Traveler-{slot.index + 1}
                <span className="text-xs font-normal text-muted-foreground">
                  {slot.label}
                </span>
              </legend>
              <input
                type="hidden"
                name={`pax-${slot.index}-type`}
                value={slot.type}
              />
              <label className="grid gap-1.5">
                <span className={labelClass}>Full Name</span>
                <Input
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
                />
              </label>
            </fieldset>
          ))}
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          {initial.showBackToAddons && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleBack}
              disabled={backPending}
              className="-ml-2 mt-3 gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden />
              {backPending ? "Loading…" : "Back to Additional Service"}
            </Button>
          )}
        </div>
      </div>
      <fieldset
        disabled={pending || backPending}
        className="min-w-0 lg:sticky lg:top-6"
      >
        {summaryPanel}
        {pending && (
          <p role="status" className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner className="size-4" />
            Saving…
          </p>
        )}
        {state.error && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {state.error}
          </p>
        )}
      </fieldset>
    </form>
  );
}
