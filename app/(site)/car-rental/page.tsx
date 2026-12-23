import type { Metadata } from "next";

import { ComingSoon } from "@/components/site/coming-soon";

export const metadata: Metadata = { title: "Car Rental" };

export default function CarRentalPage() {
  return (
    <ComingSoon
      title="Car Rental"
      description="Private cars with drivers, airport pick-ups and island-wide self-drive rentals — launching soon."
      points={[
        "Airport pick-up & drop-off",
        "Full-day charter with driver",
        "Motorbike and car self-drive",
      ]}
    />
  );
}
