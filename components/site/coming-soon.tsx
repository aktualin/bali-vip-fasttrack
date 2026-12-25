import Link from "next/link";
import { Check } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function ComingSoon({
  title,
  description,
  points,
}: {
  title: string;
  description: string;
  points: string[];
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
      <Card className="border-dashed py-10 text-center">
        <CardContent className="flex flex-col items-center px-6">
          <Badge
            variant="secondary"
            className="rounded-full text-[11px] uppercase tracking-wider"
          >
            Coming soon
          </Badge>
          <h1 className="mt-4 text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-3 max-w-md text-sm leading-7 text-muted-foreground">
            {description}
          </p>
          <ul className="mx-auto mt-6 max-w-md space-y-2 text-left text-sm">
            {points.map((point) => (
              <li key={point} className="flex gap-2">
                <Check className="mt-1 size-3.5 shrink-0 text-primary" aria-hidden />
                <span className="text-muted-foreground">{point}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="rounded-full px-6" variant="default">
              <Link href="/cari/airport-service">Browse Airport Services</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full px-6">
              <Link href="/cek-booking">My Booking</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
