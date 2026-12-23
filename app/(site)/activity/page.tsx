import type { Metadata } from "next";

import { ComingSoon } from "@/components/site/coming-soon";

export const metadata: Metadata = { title: "Activities" };

export default function ActivityPage() {
  return (
    <ComingSoon
      title="Activities & Attractions"
      description="Waterparks, rafting, cruises, eSIMs and attraction tickets with instant booking — launching soon."
      points={[
        "Attraction tickets, skip the line",
        "Water sports & rafting",
        "eSIM and connectivity",
      ]}
    />
  );
}
