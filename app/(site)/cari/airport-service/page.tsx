import type { Metadata } from "next";
import { Suspense } from "react";

import {
  ServiceDirectory,
  type DirectoryInitial,
} from "@/components/site/service-directory";
import { getAirportServiceProducts } from "@/lib/catalog";
import { parsePage } from "@/lib/pagination";

export const metadata: Metadata = { title: "Airport Service" };

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function AirportServicesPage(props: Props) {
  return (
    <main className="mx-auto max-w-[1232px] px-4 py-10 sm:px-6 lg:px-7">
      <Suspense fallback={<p role="status" className="py-8 text-sm text-muted-foreground">Finding services…</p>}>
        <Directory searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

function str(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

function int(value: string | string[] | undefined, fallback: number): number {
  const parsed = Number.parseInt(str(value), 10);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 20
    ? parsed
    : fallback;
}

async function Directory({ searchParams }: Props) {
  const sp = await searchParams;
  const products = await getAirportServiceProducts();
  const initial: DirectoryInitial = {
    type: str(sp.type),
    q: str(sp.q),
    airport: str(sp.airport),
    date: str(sp.date),
    adults: int(sp.adults, 1) || 1,
    children: int(sp.children, 0),
    infants: int(sp.infants, 0),
    page: parsePage(sp.page),
  };
  return <ServiceDirectory products={products} initial={initial} />;
}
