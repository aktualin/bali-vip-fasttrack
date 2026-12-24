import { Suspense } from "react";
import { BaliServices } from "@/components/home/bali-services";

export const metadata = { title: "Bali Airport Services" };

export default function AirportServicesPage() {
  return (
    <main>
      <h1 className="sr-only">Bali Airport Services</h1>
      <Suspense fallback={<p className="p-8">Finding services…</p>}>
        <BaliServices />
      </Suspense>
    </main>
  );
}
