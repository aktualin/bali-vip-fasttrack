import type { ReactNode } from "react";
import { MapPin } from "lucide-react";

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { addonCents, type AddonCharge } from "@/lib/booking-pricing";
import { AddonBreakdown } from "./addon-breakdown";
import { formatUsd } from "@/lib/format";
import type { CheckoutSummary } from "@/lib/checkout";

export type { CheckoutSummary };

export function ServiceSummary({
  summary,
  items,
  children,
}: {
  summary: CheckoutSummary;
  items: (AddonCharge & { id?: string; addonId?: string | null })[];
  children: ReactNode;
}) {
  const cents = addonCents(items);
  return (
    <aside className="grid h-fit gap-3.5 lg:sticky lg:top-6">
      <Card>
        <CardHeader>
          <CardTitle>Service Details</CardTitle>
        </CardHeader>
        <CardContent className="border-y py-4 text-[13px] leading-5">
          <p className="text-[15px] font-semibold text-card-foreground">
            {summary.productName}
          </p>
          <p className="mt-1 flex items-start gap-1 text-muted-foreground">
            <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {summary.location}
          </p>
          <p className="my-2">{summary.dateTime}</p>
          {summary.flight && <p className="mb-2">Flight · {summary.flight}</p>}
          <p>Passenger:</p>
          <p className="pl-2">{summary.passengers}</p>
        </CardContent>
        <CardFooter className="justify-between font-semibold">
          Sub Total <span>{formatUsd(summary.subtotalCents / 100)}</span>
        </CardFooter>
      </Card>
      {items.length > 0 && (
        <Card className="gap-0 py-0">
          <CardHeader>
            <CardTitle>Additional Details</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-0">
            <AddonBreakdown items={items} passengers={summary.passengerCount} />
          </CardContent>
          <CardFooter className="justify-between font-semibold">
            Sub Total <span>{formatUsd(cents / 100)}</span>
          </CardFooter>
        </Card>
      )}
      <Card
        className="flex-row items-center justify-between px-4 py-3.5 font-semibold"
        aria-live="polite"
      >
        Total <span>{formatUsd((summary.subtotalCents + cents) / 100)}</span>
      </Card>
      {children}
    </aside>
  );
}
