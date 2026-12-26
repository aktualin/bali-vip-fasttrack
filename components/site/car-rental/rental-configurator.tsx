"use client";

import { useMemo, useState, useTransition } from "react";
import { CarFront, Check, KeyRound, UserRound, Zap } from "lucide-react";

import { createRentalBooking } from "@/app/(site)/car-rental/actions";
import { formatUsd } from "@/lib/format";
import { RENTAL_TIME_OPTIONS } from "@/lib/rental-times";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/searchable-select";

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
      <Card className="gap-0 py-0">
        <CardHeader className="border-b py-3.5">
          <CardTitle className="text-sm font-semibold">
            Choose Driver Package
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5">
          <div
            role="radiogroup"
            aria-label="Driver option"
            className="flex flex-wrap gap-2"
          >
            <Button
              type="button"
              variant={driver === "with" ? "default" : "outline"}
              className="h-auto gap-1.5 rounded-full px-4 py-2 text-sm font-semibold"
              aria-pressed={driver === "with"}
              onClick={() => switchDriver("with")}
            >
              <UserRound className="size-4" aria-hidden />
              With Driver
            </Button>
            {selfDriveAvailable && (
              <Button
                type="button"
                variant={driver === "self" ? "default" : "outline"}
                className="h-auto gap-1.5 rounded-full px-4 py-2 text-sm font-semibold"
                aria-pressed={driver === "self"}
                onClick={() => switchDriver("self")}
              >
                <KeyRound className="size-4" aria-hidden />
                Self-drive
              </Button>
            )}
          </div>

          {hourOptions.length > 1 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Included hours / day :
              </span>
              {hourOptions.map((option) => (
                <Button
                  key={option}
                  type="button"
                  variant={activeHours === option ? "default" : "outline"}
                  className="h-auto rounded-lg px-3.5 py-2 text-sm font-semibold tabular-nums"
                  aria-pressed={activeHours === option}
                  onClick={() => {
                    setHours(option);
                    setPackageId(null);
                  }}
                >
                  {option}
                </Button>
              ))}
            </div>
          )}

          <div className="mt-4 space-y-3">
            {visiblePackages.map((pkg) => (
              <label
                key={pkg.id}
                className={`flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4 transition ${
                  selected?.id === pkg.id
                    ? "border-primary ring-1 ring-primary/30"
                    : "hover:border-primary/40"
                }`}
              >
                <span>
                  <span className="block text-sm font-semibold">
                    {pkg.name}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    from{" "}
                    <strong className="text-foreground tabular-nums">
                      {formatUsd(pkg.perDayUsd)}
                    </strong>{" "}
                    / day
                    {pkg.extraHourUsd > 0 && (
                      <span className="text-xs">
                        {" "}
                        · extra {formatUsd(pkg.extraHourUsd)}/hr
                      </span>
                    )}
                  </span>
                </span>
                {/* Native radio kept: this feeds the picker UI only — the
                    booking is created via createRentalBooking arguments. */}
                <input
                  type="radio"
                  name="rentalPackage"
                  checked={selected?.id === pkg.id}
                  onChange={() => setPackageId(pkg.id)}
                  className="size-4 shrink-0 accent-primary"
                />
              </label>
            ))}
            {visiblePackages.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No packages for this driver option yet.
              </p>
            )}
          </div>

          {selected && selected.extraHourUsd > 0 && (
            <p
              role="status"
              className="mt-4 flex items-start gap-2 rounded-lg bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800"
            >
              <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
              {selected.hoursPerDay} hours/day included · extra{" "}
              {formatUsd(selected.extraHourUsd)}/hr over this duration
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="h-fit gap-0 py-0 lg:sticky lg:top-6">
        <CardHeader className="border-b py-3.5">
          <CardTitle className="text-sm font-semibold">
            Pickup &amp; Dates
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5">
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                Pickup date :
              </span>
              {/* Native date inputs kept — naive-UTC-critical value format
                  (CLAUDE.md). Do not swap for a Radix date picker. */}
              <Input
                type="date"
                value={from}
                onChange={(event) => {
                  setFrom(event.target.value);
                  if (to && to < event.target.value) setTo(event.target.value);
                }}
                className="h-10 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                Return date :
              </span>
              <Input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(event) => setTo(event.target.value)}
                className="h-10 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                Pickup time :
              </span>
              {/* SearchableSelect: the form control underneath is still a
                  native <select> (no Radix Select in booking forms); the
                  portaled panel never clips inside the sticky column. */}
              <SearchableSelect
                value={time}
                onChange={setTime}
                options={RENTAL_TIME_OPTIONS.map((option) => ({
                  value: option,
                  label: option,
                }))}
                searchPlaceholder="Type a time, e.g. 10"
                className="w-full"
                ariaLabel="Pickup time"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                Return time :
              </span>
              <SearchableSelect
                value={returnTime}
                onChange={setReturnTime}
                options={RENTAL_TIME_OPTIONS.map((option) => ({
                  value: option,
                  label: option,
                }))}
                searchPlaceholder="Type a time, e.g. 10"
                className="w-full"
                ariaLabel="Return time"
              />
            </label>
            <p className="text-xs text-muted-foreground">
              {days > 0 ? `${days} day(s)` : "Pick a return date"} · return at{" "}
              {returnTime}
            </p>
          </div>

          <div className="mt-5 border-t pt-4">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <CarFront className="size-4 text-muted-foreground" aria-hidden />
              Payment
            </h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">
                  {selected ? selected.name : "Package"} ×{" "}
                  <span className="tabular-nums">{Math.max(days, 1)}</span> day
                </dt>
                <dd className="font-medium tabular-nums">
                  {selected ? formatUsd(total) : "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-t pt-2">
                <dt className="font-medium text-muted-foreground">Total</dt>
                <dd className="text-lg font-bold tracking-tight text-primary tabular-nums">
                  {selected ? formatUsd(total) : "—"}
                </dd>
              </div>
            </dl>
            <Button
              type="button"
              onClick={book}
              disabled={ctaDisabled}
              className="mt-4 h-11 w-full text-sm"
            >
              {ctaLabel}
            </Button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
              <Zap className="size-3.5" aria-hidden />
              Instant confirmation · Cancellable
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
