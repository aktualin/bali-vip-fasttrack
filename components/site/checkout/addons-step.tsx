"use client";

import { useState, useTransition } from "react";
import { saveAddonSelection } from "@/app/(site)/booking/[code]/actions";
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
    <div className="checkout-grid">
      <section className="min-w-0">
        <h1>Additional Service</h1>
        {addons.length ? (
          <>
            <p className="checkout-caption">
              Add complementary services to your trip (optional).
            </p>
            {initial.changed && (
              <p
                role="status"
                className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
              >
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
            className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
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
          <p role="alert" className="text-sm text-red-700">
            {"error" in quote ? quote.error : error}
          </p>
        )}
        <button
          type="button"
          className="checkout-next"
          disabled={pending || "error" in quote}
          onClick={save}
        >
          {pending ? "Saving…" : "Continue"}
        </button>
      </ServiceSummary>
    </div>
  );
}
