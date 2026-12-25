import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  RentalConfigurator,
  type ConfigPackageDTO,
} from "@/components/site/car-rental/rental-configurator";
import { RichText } from "@/components/site/rich-text";
import { getCarBySlug } from "@/lib/cars";
import { isRentalTime } from "@/lib/rental-times";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const car = await getCarBySlug(slug);
  if (!car) return { title: "Car not found" };
  return {
    title: `${car.name} — Car Rental ${car.carProfile.city}`,
    description: car.shortDescription,
  };
}

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Tomorrow (Bali calendar) as YYYY-MM-DD, for default pickup date. */
async function defaultFrom(): Promise<string> {
  await io();
  return new Date(Date.now() + (24 + 8) * 3600000).toISOString().slice(0, 10);
}

export default function CarDetailPage(props: Props) {
  return (
    <div className="bg-ivory-50 pb-16 font-sans text-navy-900 sm:pb-0">
      <Suspense fallback={<DetailSkeleton />}>
        <Detail {...props} />
      </Suspense>
    </div>
  );
}

async function Detail({ params, searchParams }: Props) {
  const { slug } = await params;
  const raw = await searchParams;
  const car = await getCarBySlug(slug);
  if (!car) notFound();

  const from = single(raw.from) ?? (await defaultFrom());
  const to = single(raw.to) ?? "";
  const ft = single(raw.ft);
  const time = isRentalTime(ft) ? ft : "10:00";
  const rt = single(raw.rt);
  const returnTime = isRentalTime(rt) ? rt : time;
  const driver = single(raw.driver) === "self" ? "self" : "with";
  const profile = car.carProfile;

  const packages: ConfigPackageDTO[] = car.carPackages.map((pkg) => ({
    id: pkg.id,
    name: pkg.name,
    driverOption: pkg.driverOption,
    hoursPerDay: pkg.hoursPerDay,
    perDayUsd: pkg.perDayUsd,
    extraHourUsd: pkg.extraHourUsd,
  }));

  return (
    <main className="mx-auto max-w-[1232px] px-4 py-8 lg:px-7">
      <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
        <Link href="/" className="hover:text-blue-600">
          Home
        </Link>{" "}
        ›{" "}
        <Link href="/car-rental" className="hover:text-blue-600">
          Car Rental
        </Link>{" "}
        ›{" "}
        <Link
          href={`/car-rental?city=${encodeURIComponent(profile.city)}`}
          className="hover:text-blue-600"
        >
          {profile.city}
        </Link>{" "}
        › <span className="font-semibold text-navy-900">{car.name}</span>
      </nav>

      {/* Step indicator (tondest-style) */}
      <ol
        aria-label="Booking progress"
        className="mt-5 flex flex-wrap items-center justify-center gap-2 text-sm"
      >
        {[
          ["Select Car", true],
          ["Choose Package", false],
          ["Driver Info", false],
          ["Book", false],
        ].map(([label, done], index) => (
          <li key={label as string} className="flex items-center gap-2">
            {index > 0 && (
              <span
                aria-hidden
                className={`h-px w-8 ${done ? "bg-emerald-500" : "bg-ivory-300"}`}
              />
            )}
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                done ? "bg-emerald-500" : index === 1 ? "bg-orange-400" : "bg-ivory-300"
              }`}
            />
            <span
              className={
                index === 1
                  ? "font-semibold text-navy-900"
                  : done
                    ? "font-semibold text-emerald-700"
                    : "text-slate-400"
              }
            >
              {label}
            </span>
          </li>
        ))}
      </ol>

      {/* Gallery */}
      <div className="mt-6 grid gap-3 lg:grid-cols-[2fr_1fr]">
        <div className="flex h-72 items-center justify-center overflow-hidden rounded-3xl bg-ivory-100 sm:h-96">
          {car.images[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={car.images[0].url}
              alt={car.images[0].alt ?? car.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-6xl" aria-hidden>
              🚗
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          {car.images.slice(1, 3).map((image) => (
            <div
              key={image.id}
              className="flex h-36 items-center justify-center overflow-hidden rounded-2xl bg-ivory-100"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.alt ?? car.name}
                className="h-full w-full object-cover"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Info card */}
      <section className="form-panel mt-6">
        <p className="text-xs font-bold uppercase tracking-widest text-orange-500">
          {profile.vehicleClass}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
          {car.name}
        </h1>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
          <span className="font-semibold text-navy-900">
            {profile.seats} Passengers
          </span>
          <span className="font-semibold text-navy-900">
            {profile.luggage} Luggage
          </span>
          <span>
            📍 {profile.area}
            {profile.area !== profile.city ? `, ${profile.city}` : ""}
          </span>
          <span>
            🔄 {profile.transmission === "AUTOMATIC" ? "Automatic" : "Manual"}
          </span>
          {profile.fuel && <span>⛽ {profile.fuel}</span>}
          {profile.amenities.map((amenity) => (
            <span key={amenity}>✓ {amenity}</span>
          ))}
        </p>
        <p className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            ⚡ Instant confirmation
          </span>
          <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            ↩️ Cancellable
          </span>
          <span className="rounded-lg bg-ivory-100 px-3 py-1.5 text-xs font-semibold text-navy-900/80">
            {packages.some((pkg) => pkg.driverOption === "WITH_DRIVER")
              ? "🧑‍✈️ With Driver"
              : "🔑 Self-drive only"}
          </span>
        </p>
      </section>

      <section className="form-panel mt-4">
        <h2 className="font-display text-lg font-semibold text-navy-900">
          About This Car
        </h2>
        <RichText
          value={car.description}
          className="mt-2 text-sm leading-6 text-slate-600"
        />
      </section>

      <div className="mt-6">
        <RentalConfigurator
          slug={car.slug}
          packages={packages}
          selfDriveAvailable={profile.selfDriveAvailable}
          initialDriver={driver}
          initialFrom={from}
          initialTo={to}
          initialTime={time}
          initialReturnTime={returnTime}
        />
      </div>

      <details className="form-panel mt-6 bg-navy-900 !text-ivory-50">
        <summary className="cursor-pointer list-none text-sm font-semibold text-ivory-50">
          🛡️ Terms & Conditions — by booking you are deemed to accept them.
          Click to read.
        </summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-5 text-ivory-100/80">
          <li>Rental days are counted inclusively (pickup → return date).</li>
          <li>
            Each rental day includes the package&apos;s hours; extra hours are
            billed at the package&apos;s hourly rate on return.
          </li>
          <li>
            A valid driving licence (and international permit for self-drive)
            must be presented at pickup.
          </li>
          <li>Fuel, parking and tolls are excluded unless stated otherwise.</li>
        </ul>
      </details>
    </main>
  );
}

function DetailSkeleton() {
  return (
    <main className="mx-auto max-w-[1232px] animate-pulse px-4 py-8 lg:px-7">
      <div className="h-96 rounded-3xl bg-zinc-200" />
      <div className="mt-6 h-40 rounded-3xl bg-zinc-200" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="h-72 rounded-3xl bg-zinc-200" />
        <div className="h-96 rounded-3xl bg-zinc-200" />
      </div>
    </main>
  );
}
