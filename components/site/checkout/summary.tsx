import type { ReactNode } from "react";
import { addonCents, type AddonCharge } from "@/lib/booking-pricing";
import { AddonBreakdown } from "./addon-breakdown";
import { formatUsd } from "@/lib/format";

export interface CheckoutSummary {
  productName: string;
  location: string;
  dateTime: string;
  passengers: string;
  passengerCount: number;
  flight: string | null;
  subtotalCents: number;
}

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
      <section className="checkout-card">
        <h2 className="p-4 font-bold">Service Details</h2>
        <div className="border-y border-slate-100 p-4 text-[13px] leading-5 text-slate-700">
          <p className="text-[15px] font-bold text-gray-900">
            {summary.productName}
          </p>
          <p className="mt-1 text-slate-500">📍 {summary.location}</p>
          <p className="my-2">{summary.dateTime}</p>
          {summary.flight && <p className="mb-2">Flight · {summary.flight}</p>}
          <p>Passenger:</p>
          <p className="pl-2">{summary.passengers}</p>
        </div>
        <p className="flex justify-between p-4 font-bold">
          Sub Total <span>{formatUsd(summary.subtotalCents / 100)}</span>
        </p>
      </section>
      {items.length > 0 && (
        <section className="checkout-card">
          <h2 className="p-4 font-bold">Additional Details</h2>
          <div className="border-t border-slate-100 px-4">
            <AddonBreakdown items={items} passengers={summary.passengerCount} />
          </div>
          <p className="flex justify-between border-t border-slate-100 p-4 font-bold">
            Sub Total <span>{formatUsd(cents / 100)}</span>
          </p>
        </section>
      )}
      <p
        className="checkout-card flex justify-between p-4 font-bold"
        aria-live="polite"
      >
        Total <span>{formatUsd((summary.subtotalCents + cents) / 100)}</span>
      </p>
      {children}
    </aside>
  );
}
