import type { Metadata } from "next";
import { Suspense } from "react";

import { TourListingView } from "@/components/site/tour/listing-view";
import type { TourFilter } from "@/lib/tour-catalog";

export const metadata: Metadata = {
  title: "Tour Package — find your dream tour",
  description:
    "Browse all-inclusive tour packages by country and destination, with day-by-day itineraries and group-size pricing.",
};

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function TourPackagePage(props: Props) {
  return (
    <Suspense
      fallback={
        <main className="bg-muted/30 py-24 text-center text-sm text-muted-foreground">
          Finding tour packages…
        </main>
      }
    >
      <Listing searchParams={props.searchParams} />
    </Suspense>
  );
}

function str(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

async function Listing({ searchParams }: Props) {
  const sp = await searchParams;
  const filter: TourFilter = { loc: str(sp.loc), country: str(sp.country) };
  return <TourListingView filter={filter} query={str(sp.q)} />;
}
