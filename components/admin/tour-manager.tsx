"use client";

import { useActionState } from "react";

import {
  deleteTourStop,
  deleteTourTier,
  saveTourInfo,
  saveTourStop,
  saveTourTier,
  type TourFormState,
} from "@/app/admin/(panel)/products/actions";

export interface AdminTourStopRow {
  id: string;
  day: number;
  name: string;
  description: string | null;
  tags: string[];
  sortOrder: number;
}

export interface AdminTourTierRow {
  id: string;
  pax: number;
  pricePerPaxUsd: number;
}

export interface AdminTourData {
  /** null = the 1-1 TourPackageInfo row has not been created yet. */
  info: {
    destination: string;
    durationDays: number;
    nights: number;
    packageTag: string | null;
    highlights: string[];
    termsAndConditions: string | null;
  } | null;
  stops: AdminTourStopRow[];
  tiers: AdminTourTierRow[];
}

interface TourManagerProps {
  productId: string;
  tour: AdminTourData;
}

const inputClass = "field";

function TourInfoForm({
  productId,
  info,
}: {
  productId: string;
  info: AdminTourData["info"];
}) {
  const [state, formAction, pending] = useActionState<TourFormState, FormData>(
    saveTourInfo.bind(null, productId),
    { error: null },
  );

  return (
    <form action={formAction} className="form-panel grid gap-4 sm:grid-cols-2">
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 sm:col-span-2">
        Destination *
        <input
          name="destination"
          required
          defaultValue={info?.destination ?? ""}
          placeholder="e.g. Ubud, Tegallalang & Gunung Kawi"
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Duration in days * (1 = day tour)
        <input
          name="durationDays"
          type="number"
          min="1"
          max="60"
          required
          defaultValue={info?.durationDays ?? 1}
          className={`mt-1 w-20 ${inputClass}`}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Nights
        <input
          name="nights"
          type="number"
          min="0"
          max="60"
          required
          defaultValue={info?.nights ?? 0}
          className={`mt-1 w-20 ${inputClass}`}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Package tag (optional, badge shown on cards)
        <input
          name="packageTag"
          defaultValue={info?.packageTag ?? ""}
          placeholder="ALL-IN"
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 sm:col-span-2">
        Highlights (one per line, emoji allowed)
        <textarea
          name="highlights"
          rows={4}
          defaultValue={info?.highlights.join("\n") ?? ""}
          placeholder={
            "🌅 Sunrise at Tegallalang terraces\n🐒 Sacred Monkey Forest"
          }
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 sm:col-span-2">
        Terms &amp; conditions (optional)
        <textarea
          name="termsAndConditions"
          rows={3}
          defaultValue={info?.termsAndConditions ?? ""}
          placeholder="Cancellation policy, what to bring, age limits…"
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="primary-action">
          Save tour details
        </button>
      </div>
      {state.error && (
        <p className="text-xs text-red-600 sm:col-span-2">{state.error}</p>
      )}
    </form>
  );
}

function StopForm({
  productId,
  stop,
  defaultDay = 1,
  defaultSortOrder = 1,
}: {
  productId: string;
  stop?: AdminTourStopRow;
  defaultDay?: number;
  defaultSortOrder?: number;
}) {
  const [state, formAction, pending] = useActionState<TourFormState, FormData>(
    saveTourStop.bind(null, productId, stop?.id),
    { error: null },
  );

  return (
    <form action={formAction} className="form-panel space-y-3">
      <div className="flex flex-wrap items-end gap-4">
        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Day
          <input
            name="day"
            type="number"
            min="1"
            max="60"
            required
            defaultValue={stop?.day ?? defaultDay}
            className={`mt-1 w-16 ${inputClass}`}
          />
        </label>
        <label className="block grow basis-56 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Name
          <input
            name="name"
            required
            defaultValue={stop?.name ?? ""}
            placeholder="e.g. Uluwatu Temple sunset"
            className={`mt-1 w-full ${inputClass}`}
          />
        </label>
        <label className="block grow basis-56 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Description (optional)
          <input
            name="description"
            defaultValue={stop?.description ?? ""}
            placeholder="What happens at this stop"
            className={`mt-1 w-full ${inputClass}`}
          />
        </label>
        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Order
          <input
            name="sortOrder"
            type="number"
            min="0"
            max="9999"
            required
            defaultValue={stop?.sortOrder ?? defaultSortOrder}
            className={`mt-1 w-20 ${inputClass}`}
          />
        </label>
        <button type="submit" disabled={pending} className="primary-action">
          {stop ? "Save" : "Add stop"}
        </button>
      </div>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Tags (one per line)
        <textarea
          name="tags"
          rows={2}
          defaultValue={stop?.tags.join("\n") ?? ""}
          placeholder={"Admission Ticket Included\nHotel pickup & drop-off"}
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      {state.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}

function TierForm({
  productId,
  tier,
}: {
  productId: string;
  tier?: AdminTourTierRow;
}) {
  const [state, formAction, pending] = useActionState<TourFormState, FormData>(
    saveTourTier.bind(null, productId, tier?.id),
    { error: null },
  );

  return (
    <form
      action={formAction}
      className="form-panel flex flex-wrap items-end gap-4"
    >
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Group size (pax)
        <input
          name="pax"
          type="number"
          min="1"
          max="100"
          required
          defaultValue={tier?.pax ?? ""}
          placeholder="2"
          className={`mt-1 w-20 ${inputClass}`}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Price per pax (USD)
        <input
          name="pricePerPaxUsd"
          type="number"
          step="0.01"
          min="0.01"
          required
          defaultValue={tier?.pricePerPaxUsd ?? ""}
          placeholder="95"
          className={`mt-1 w-28 ${inputClass}`}
        />
      </label>
      <button type="submit" disabled={pending} className="primary-action">
        {tier ? "Save" : "Add tier"}
      </button>
      {state.error && (
        <p className="w-full text-xs text-red-600">{state.error}</p>
      )}
    </form>
  );
}

/**
 * Per-product tour-package editor for the admin panel: the 1-1 tour details,
 * itinerary stops and group-size price tiers behind the public tour pages.
 * Stops and tiers are children of the info row, so they unlock after the
 * first "Save tour details".
 */
export function TourManager({ productId, tour }: TourManagerProps) {
  const lastStop = tour.stops[tour.stops.length - 1];

  return (
    <section id="tour" className="space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          Tour package
        </h2>
        <p className="text-xs text-zinc-500">
          Itinerary, highlights and group-size pricing for the public tour
          pages.
        </p>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          Tour details
        </h3>
        <TourInfoForm productId={productId} info={tour.info} />
        {!tour.info && (
          <p className="text-xs text-zinc-500">
            Itinerary stops and price tiers unlock after the first save.
          </p>
        )}
      </div>

      {tour.info && (
        <>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              Itinerary stops ({tour.stops.length})
            </h3>
            {tour.stops.map((stop) => (
              <div key={stop.id} className="space-y-1">
                <StopForm productId={productId} stop={stop} />
                <form
                  action={async () => {
                    await deleteTourStop(stop.id);
                  }}
                  className="flex justify-end"
                >
                  <button
                    type="submit"
                    className="text-xs font-medium text-red-600 underline-offset-2 hover:underline"
                  >
                    Delete stop
                  </button>
                </form>
              </div>
            ))}
            <StopForm
              productId={productId}
              defaultDay={lastStop?.day ?? 1}
              defaultSortOrder={(lastStop?.sortOrder ?? 0) + 1}
            />
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              Price tiers ({tour.tiers.length})
            </h3>
            <p className="text-xs text-zinc-500">
              Per-pax price when the group size equals pax. Leave empty to use
              the flat product price.
            </p>
            {tour.tiers.map((tier) => (
              <div key={tier.id} className="space-y-1">
                <TierForm productId={productId} tier={tier} />
                <form
                  action={async () => {
                    await deleteTourTier(tier.id);
                  }}
                  className="flex justify-end"
                >
                  <button
                    type="submit"
                    className="text-xs font-medium text-red-600 underline-offset-2 hover:underline"
                  >
                    Delete tier
                  </button>
                </form>
              </div>
            ))}
            <TierForm productId={productId} />
          </div>
        </>
      )}
    </section>
  );
}
