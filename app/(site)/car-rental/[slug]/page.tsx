import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  CarFront,
  Check,
  Gauge,
  Luggage,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";

import {
  RentalConfigurator,
  type ConfigPackageDTO,
} from "@/components/site/car-rental/rental-configurator";
import { RichText } from "@/components/site/rich-text";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Skeleton } from "@/components/ui/skeleton";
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
    <div className="bg-muted/40 pb-16 sm:pb-0">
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
    <main className="mx-auto max-w-[1232px] px-4 py-8 text-foreground lg:px-7">
      <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Home
        </Link>{" "}
        ›{" "}
        <Link href="/car-rental" className="hover:text-foreground">
          Car Rental
        </Link>{" "}
        ›{" "}
        <Link
          href={`/car-rental?city=${encodeURIComponent(profile.city)}`}
          className="hover:text-foreground"
        >
          {profile.city}
        </Link>{" "}
        ›{" "}
        <span className="font-semibold text-foreground">{car.name}</span>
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
                className={`h-px w-8 ${done ? "bg-primary" : "bg-border"}`}
              />
            )}
            <span
              className={`grid size-5 place-items-center rounded-full text-[10px] ${
                done
                  ? "bg-primary text-primary-foreground"
                  : index === 1
                    ? "border-2 border-primary font-bold"
                    : "border bg-background text-muted-foreground"
              }`}
              aria-hidden
            >
              {done ? <Check className="size-3" /> : index + 1}
            </span>
            <span
              className={
                index === 1
                  ? "font-semibold"
                  : done
                    ? "font-medium text-primary"
                    : "text-muted-foreground"
              }
            >
              {label}
            </span>
          </li>
        ))}
      </ol>

      {/* Gallery */}
      <div className="mt-6 grid gap-3 lg:grid-cols-[2fr_1fr]">
        <div className="flex h-72 items-center justify-center overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10 sm:h-96">
          {car.images[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={car.images[0].url}
              alt={car.images[0].alt ?? car.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <CarFront className="size-24 text-muted-foreground/40" aria-hidden />
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          {car.images.slice(1, 3).map((image) => (
            <div
              key={image.id}
              className="flex h-36 items-center justify-center overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10"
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
      <Card className="mt-6 gap-0 py-0">
        <CardContent className="p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            {profile.vehicleClass}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-balance">
            {car.name}
          </h1>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge variant="secondary" className="gap-1 rounded-full tabular-nums">
              <Users className="size-3.5" aria-hidden /> {profile.seats} Passengers
            </Badge>
            <Badge variant="secondary" className="gap-1 rounded-full tabular-nums">
              <Luggage className="size-3.5" aria-hidden /> {profile.luggage} Luggage
            </Badge>
            <Badge variant="secondary" className="gap-1 rounded-full">
              <MapPin className="size-3.5" aria-hidden />
              {profile.area}
              {profile.area !== profile.city ? `, ${profile.city}` : ""}
            </Badge>
            <Badge variant="secondary" className="gap-1 rounded-full">
              <Gauge className="size-3.5" aria-hidden />
              {profile.transmission === "AUTOMATIC" ? "Automatic" : "Manual"}
            </Badge>
            {profile.fuel && (
              <Badge variant="secondary" className="rounded-full">
                {profile.fuel}
              </Badge>
            )}
            {packages.some((pkg) => pkg.driverOption === "WITH_DRIVER") ? (
              <Badge variant="outline" className="rounded-full font-normal">
                With Driver available
              </Badge>
            ) : (
              <Badge variant="outline" className="rounded-full font-normal">
                Self-drive only
              </Badge>
            )}
          </div>
          <p className="mt-4 flex flex-wrap gap-2">
            <Badge className="gap-1 rounded-md bg-emerald-100 px-2.5 py-1 text-emerald-700 shadow-none">
              <Check className="size-3.5" aria-hidden />
              Instant confirmation
            </Badge>
            <Badge className="gap-1 rounded-md bg-emerald-100 px-2.5 py-1 text-emerald-700 shadow-none">
              Cancellable
            </Badge>
          </p>
          {profile.amenities.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 border-t pt-4 text-sm text-muted-foreground">
              {profile.amenities.map((amenity) => (
                <li key={amenity} className="flex items-center gap-1.5">
                  <Check className="size-3.5 shrink-0 text-emerald-600" aria-hidden />
                  {amenity}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="mt-4 gap-0 py-0">
        <CardHeader className="border-b py-3.5">
          <CardTitle className="text-sm font-semibold">
            About This Car
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5">
          <RichText
            value={car.description}
            className="text-sm leading-6 text-muted-foreground"
          />
        </CardContent>
      </Card>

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

      {/* Long rental terms — genuinely better collapsed (accordion). */}
      <Accordion
        type="single"
        collapsible
        className="mt-6 rounded-xl bg-card px-4 ring-1 ring-foreground/10"
      >
        <AccordionItem value="terms" className="border-b-0">
          <AccordionTrigger className="text-sm font-semibold">
            <span className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-muted-foreground" aria-hidden />
              Terms &amp; Conditions
              <span className="font-normal text-muted-foreground">
                — by booking you are deemed to accept them. Click to read.
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <ul className="list-disc space-y-1.5 pb-1 pl-5 text-sm leading-6 text-muted-foreground">
              <li>Rental days are counted inclusively (pickup → return date).</li>
              <li>
                Each rental day includes the package&apos;s hours; extra hours
                are billed at the package&apos;s hourly rate on return.
              </li>
              <li>
                A valid driving licence (and international permit for self-drive)
                must be presented at pickup.
              </li>
              <li>
                Fuel, parking and tolls are excluded unless stated otherwise.
              </li>
            </ul>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </main>
  );
}

function DetailSkeleton() {
  return (
    <main className="mx-auto max-w-[1232px] animate-pulse px-4 py-8 lg:px-7">
      <Skeleton className="h-96 rounded-2xl" />
      <Skeleton className="mt-6 h-40 rounded-2xl" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    </main>
  );
}
