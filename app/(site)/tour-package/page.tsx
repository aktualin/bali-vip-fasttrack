import type { Metadata } from "next";

import { ComingSoon } from "@/components/site/coming-soon";

export const metadata: Metadata = { title: "Tour Packages" };

export default function TourPackagePage() {
  return (
    <ComingSoon
      title="Tour Packages"
      description="Curated Bali and Indonesia tour packages with private guides — launching soon."
      points={[
        "Private day tours with guide",
        "Sunrise trekking & waterfalls",
        "Multi-day island hopping",
      ]}
    />
  );
}
