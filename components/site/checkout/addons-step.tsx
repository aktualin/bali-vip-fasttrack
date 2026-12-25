"use client";

import { useState, useTransition } from "react";
import { TriangleAlert } from "lucide-react";

import { saveAddonSelection } from "@/app/(site)/booking/[code]/actions";
import { Button } from "@/components/ui/button";
import {
  priceAddons,
  type AddonOption,
  type AddonSelectionItem,
} from "@/lib/booking-pricing";
import { AddonPicker } from "./addon-picker";
import { ServiceSummary, type CheckoutSummary } from "./summary";

export function AddonsStep({
  bookingCode,
  addons,
  initial,
  summary,
}: {
  bookingCode: string;
  addons: AddonOption[];
  initial: { selection: AddonSelectionItem[]; changed: boolean };
  summary: CheckoutSummary;
}) {
  const [selection, setSelection] = useState(initial.selection);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const quote = priceAddons(addons, selection, summary.passengerCount);

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await saveAddonSelection(bookingCode, selection);
      if (result.error) setError(result.error);
      else window.scrollTo(0, 0);
    });
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">
          Additional Service
        </h1>
        {addons.length ? (
          <>
            <p className="mt-1 mb-4 text-sm text-muted-foreground">
              Add complementary services to your trip (optional).
            </p>
            {initial.changed && (
              <p
                role="status"
                className="mb-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                Some services or prices have changed. Review your selection
                before continuing.
              </p>
            )}
            <AddonPicker
              addons={addons}
              passengers={summary.passengerCount}
              selection={selection}
              pending={pending}
              onChange={(items) => {
                setSelection(items);
                setError(null);
              }}
            />
          </>
        ) : (
          <p
            role="status"
            className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200"
          >
            Your selected add-ons are no longer available. Review the updated
            total and continue without them.
          </p>
        )}
      </section>
      <ServiceSummary
        summary={summary}
        items={"rows" in quote ? quote.rows : []}
      >
        {("error" in quote || error) && (
          <p role="alert" className="text-sm text-destructive">
            {"error" in quote ? quote.error : error}
          </p>
        )}
        <Button
          type="button"
          className="w-full"
          disabled={pending || "error" in quote}
          onClick={save}
        >
          {pending ? "Saving…" : "Continue"}
        </Button>
      </ServiceSummary>
    </div>
  );
}
