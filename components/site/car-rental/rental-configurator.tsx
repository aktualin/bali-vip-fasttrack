"use client";

import { useMemo, useState, useTransition } from "react";

import { createRentalBooking } from "@/app/(site)/car-rental/actions";
import { formatUsd } from "@/lib/format";
import { RENTAL_TIME_OPTIONS } from "@/lib/rental-times";

export interface ConfigPackageDTO {
  id: string;
  name: string;
  driverOption: "WITH_DRIVER" | "SELF_DRIVE";
  hoursPerDay: number;
  perDayUsd: number;
  extraHourUsd: number;
}

export interface RentalConfiguratorProps {
  slug: string;
  packages: ConfigPackageDTO[];
  selfDriveAvailable: boolean;
  initialDriver: "with" | "self";
  initialFrom: string;
  initialTo: string;
  initialTime: string;
  initialReturnTime: string;
}

function dayCount(from: string, to: string): number {
  const start = Date.parse(from + "T00:00:00Z");
  const end = Date.parse(to + "T00:00:00Z");
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.round((end - start) / 86400000) + 1;
}

/**
 * Detail-page booking box (tondest-style): driver option, included-hours
 * chips, package cards, pickup/return dates and a live payment summary.
 * The displayed total is indicative only — the server recomputes it in
 * `createRentalBooking` from database prices.
 */
export function RentalConfigurator({
  slug,
  packages,
  selfDriveAvailable,
  initialDriver,
  initialFrom,
  initialTo,
  initialTime,
  initialReturnTime,
}: RentalConfiguratorProps) {
  const [driver, setDriver] = useState<"with" | "self">(
    initialDriver === "self" && selfDriveAvailable ? "self" : "with",
  );
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [time, setTime] = useState(initialTime);
  const [returnTime, setReturnTime] = useState(initialReturnTime);
  const [packageId, setPackageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const driverOption = driver === "self" ? "SELF_DRIVE" : "WITH_DRIVER";
  const driverPackages = packages.filter(
    (pkg) => pkg.driverOption === driverOption,
  );
  const hourOptions = useMemo(
    () =>
      Array.from(new Set(driverPackages.map((pkg) => pkg.hoursPerDay))).sort(
        (a, b) => b - a,
      ),
    [driverPackages],
  );
  const [hours, setHours] = useState<number | null>(null);
  const activeHours = hours ?? hourOptions[0] ?? null;
  const visiblePackages = driverPackages.filter(
    (pkg) => pkg.hoursPerDay === activeHours,
  );
  const selected = visiblePackages.find((pkg) => pkg.id === packageId) ?? null;

  const days = dayCount(from, to);
  const total = selected ? selected.perDayUsd * Math.max(days, 1) : 0;

  function switchDriver(next: "with" | "self") {
    setDriver(next);
    setPackageId(null);
    setHours(null);
  }

  function book() {
    if (!selected || days < 1) return;
    setError(null);
    startTransition(async () => {
      const result = await createRentalBooking({
        slug,
        packageId: selected.id,
        startDate: from,
        endDate: to,
        startTime: time,
        endTime: returnTime,
      });
      // On success the action redirects; errors surface here.
      if (result?.error) setError(result.error);
    });
  }

  const ctaLabel = !selected
    ? "Choose a package"
    : days < 1
      ? "Choose dates"
      : pending
        ? "Booking…"
        : "Book Now";
  const ctaDisabled = !selected || days < 1 || pending;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <section className="form-panel">
        <h2 className="border-l-4 border-orange-400 pl-3 font-display text-xl font-semibold text-navy-900">
          Choose Driver Package
        </h2>

        <div
          role="radiogroup"
          aria-label="Driver option"
          className="mt-4 flex flex-wrap gap-2"
        >
          <button
            type="button"
            onClick={() => switchDriver("with")}
            className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
              driver === "with"
                ? "border-blue-500 bg-blue-50 text-blue-700"
                : "border-ivory-300 bg-white text-navy-900/70 hover:border-blue-300"
            }`}
          >
            🧑‍✈️ With Driver
          </button>
          {selfDriveAvailable && (
            <button
              type="button"
              onClick={() => switchDriver("self")}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                driver === "self"
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-ivory-300 bg-white text-navy-900/70 hover:border-blue-300"
              }`}
            >
              🔑 Self-drive
            </button>
          )}
        </div>

        {hourOptions.length > 1 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">
              Included hours / day :
            </span>
            {hourOptions.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => {
                  setHours(option);
                  setPackageId(null);
                }}
                className={`rounded-lg border px-3.5 py-2 text-sm font-semibold transition ${
                  activeHours === option
                    ? "border-orange-400 bg-orange-50 text-orange-600"
                    : "border-ivory-300 bg-white text-navy-900/70 hover:border-blue-300"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 space-y-3">
          {visiblePackages.map((pkg) => (
            <label
              key={pkg.id}
              className={`flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 transition ${
                selected?.id === pkg.id
                  ? "border-orange-400 ring-1 ring-orange-300"
                  : "border-ivory-200 hover:border-blue-300"
              }`}
            >
              <span>
                <span className="block text-sm font-semibold text-navy-900">
                  {pkg.name}
                </span>
                <span className="mt-0.5 block text-sm text-slate-600">
                  from{" "}
                  <strong className="text-orange-500">
                    {formatUsd(pkg.perDayUsd)}
                  </strong>{" "}
                  / day
                  {pkg.extraHourUsd > 0 && (
                    <span className="text-xs text-slate-500">
                      {" "}
                      · extra {formatUsd(pkg.extraHourUsd)}/hr
                    </span>
                  )}
                </span>
              </span>
              <input
                type="radio"
                name="rentalPackage"
                checked={selected?.id === pkg.id}
                onChange={() => setPackageId(pkg.id)}
                className="h-5 w-5 accent-orange-500"
              />
            </label>
          ))}
          {visiblePackages.length === 0 && (
            <p className="text-sm text-slate-600">
              No packages for this driver option yet.
            </p>
          )}
        </div>

        {selected && selected.extraHourUsd > 0 && (
          <p
            role="status"
            className="mt-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800"
          >
            ✓ {selected.hoursPerDay} hours/day included · extra{" "}
            {formatUsd(selected.extraHourUsd)}/hr over this duration
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600"
          >
            {error}
          </p>
        )}
      </section>

      <aside className="form-panel h-fit lg:sticky lg:top-6">
        <h2 className="text-lg font-semibold text-navy-900">Pickup & Dates</h2>
        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="field-label">Pickup date :</span>
            <input
              type="date"
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                if (to && to < event.target.value) setTo(event.target.value);
              }}
              className="field"
            />
          </label>
          <label className="block">
            <span className="field-label">Return date :</span>
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
              className="field"
            />
          </label>
          <label className="block">
            <span className="field-label">Pickup time :</span>
            <select
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="field"
            >
              {RENTAL_TIME_OPTIONS.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="field-label">Return time :</span>
            <select
              value={returnTime}
              onChange={(event) => setReturnTime(event.target.value)}
              className="field"
            >
              {RENTAL_TIME_OPTIONS.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <p className="text-xs text-slate-500">
            {days > 0 ? `${days} day(s)` : "Pick a return date"} · return at{" "}
            {returnTime}
          </p>
        </div>

        <div className="mt-5 border-t border-ivory-200 pt-4">
          <h3 className="text-lg font-semibold text-navy-900">Payment</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">
                {selected ? selected.name : "Package"} × {Math.max(days, 1)}{" "}
                day
              </dt>
              <dd className="font-medium text-navy-900">
                {selected ? formatUsd(total) : "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-ivory-200 pt-2">
              <dt className="font-medium text-slate-600">Total</dt>
              <dd className="font-display text-lg font-semibold text-orange-500">
                {selected ? formatUsd(total) : "—"}
              </dd>
            </div>
          </dl>
          <button
            type="button"
            onClick={book}
            disabled={ctaDisabled}
            className="primary-action mt-4 w-full disabled:cursor-not-allowed disabled:bg-orange-300"
          >
            {ctaLabel}
          </button>
          <p className="mt-3 text-center text-xs text-slate-500">
            ⚡ Instant confirmation · ↩️ Cancellable
          </p>
        </div>
      </aside>
    </div>
  );
}
