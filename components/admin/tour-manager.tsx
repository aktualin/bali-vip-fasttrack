"use client";

import { useActionState } from "react";
import { ListOrdered, Map, MapPin, Trash2, Users } from "lucide-react";

import {
  deleteTourStop,
  deleteTourTier,
  saveTourInfo,
  saveTourStop,
  saveTourTier,
  type TourFormState,
} from "@/app/admin/(panel)/products/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/admin/rich-text-editor";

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

const fieldLabel = "block text-xs font-medium text-muted-foreground";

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
    <Card className="gap-0 py-0">
      <form action={formAction}>
        <CardHeader className="flex-row items-center gap-2 border-b px-4 py-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            <MapPin className="size-3.5" />
          </span>
          <CardTitle className="text-sm font-semibold">Tour details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 px-4 py-4 sm:grid-cols-2">
        <Label className={`${fieldLabel} sm:col-span-2`}>
          Destination *
          <Input
            name="destination"
            required
            defaultValue={info?.destination ?? ""}
            placeholder="e.g. Ubud, Tegallalang & Gunung Kawi"
            className="mt-1.5 w-full"
          />
        </Label>
        <Label className={fieldLabel}>
          Duration in days * (1 = day tour)
          <Input
            name="durationDays"
            type="number"
            min="1"
            max="60"
            required
            defaultValue={info?.durationDays ?? 1}
            className="mt-1.5 w-24"
          />
        </Label>
        <Label className={fieldLabel}>
          Nights
          <Input
            name="nights"
            type="number"
            min="0"
            max="60"
            required
            defaultValue={info?.nights ?? 0}
            className="mt-1.5 w-24"
          />
        </Label>
        <Label className={`${fieldLabel} sm:col-span-2`}>
          Package tag (optional, badge shown on cards)
          <Input
            name="packageTag"
            defaultValue={info?.packageTag ?? ""}
            placeholder="ALL-IN"
            className="mt-1.5 w-full"
          />
        </Label>
        <Label className={`${fieldLabel} sm:col-span-2`}>
          Highlights (one per line, emoji allowed)
          <Textarea
            name="highlights"
            rows={4}
            defaultValue={info?.highlights.join("\n") ?? ""}
            placeholder={
              "🌅 Sunrise at Tegallalang terraces\n🐒 Sacred Monkey Forest"
            }
            className="mt-1.5 w-full"
          />
        </Label>
        <div className="sm:col-span-2">
          <RichTextEditor
            name="termsAndConditions"
            label="Terms & conditions (optional)"
            defaultValue={info?.termsAndConditions ?? ""}
          />
        </div>
        {state.error && (
          <p className="text-sm text-destructive sm:col-span-2">{state.error}</p>
        )}
        <div className="sm:col-span-2">
          <Button type="submit" disabled={pending}>
            Save tour details
          </Button>
        </div>
        </CardContent>
      </form>
    </Card>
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
    <Card size="sm">
      <form action={formAction} className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <Label className={fieldLabel}>
            Day
            <Input
              name="day"
              type="number"
              min="1"
              max="60"
              required
              defaultValue={stop?.day ?? defaultDay}
              className="mt-1.5 w-16"
            />
          </Label>
          <Label className={`${fieldLabel} grow basis-56`}>
            Name
            <Input
              name="name"
              required
              defaultValue={stop?.name ?? ""}
              placeholder="e.g. Uluwatu Temple sunset"
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className={fieldLabel}>
            Order
            <Input
              name="sortOrder"
              type="number"
              min="0"
              max="9999"
              required
              defaultValue={stop?.sortOrder ?? defaultSortOrder}
              className="mt-1.5 w-20"
            />
          </Label>
          <Button type="submit" disabled={pending} size="sm">
            {stop ? "Save" : "Add stop"}
          </Button>
        </div>
        <RichTextEditor
          name="description"
          label="Description (optional)"
          defaultValue={stop?.description ?? ""}
        />
        <Label className={fieldLabel}>
          Tags (one per line)
          <Textarea
            name="tags"
            rows={2}
            defaultValue={stop?.tags.join("\n") ?? ""}
            placeholder={"Admission Ticket Included\nHotel pickup & drop-off"}
            className="mt-1.5 w-full"
          />
        </Label>
        {state.error && (
          <p className="text-sm text-destructive">{state.error}</p>
        )}
      </form>
    </Card>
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
    <Card size="sm">
      <form action={formAction} className="flex flex-wrap items-end gap-3">
        <Label className={fieldLabel}>
          Group size (pax)
          <Input
            name="pax"
            type="number"
            min="1"
            max="100"
            required
            defaultValue={tier?.pax ?? ""}
            placeholder="2"
            className="mt-1.5 w-24"
          />
        </Label>
        <Label className={fieldLabel}>
          Price per pax (USD)
          <Input
            name="pricePerPaxUsd"
            type="number"
            step="0.01"
            min="0.01"
            required
            defaultValue={tier?.pricePerPaxUsd ?? ""}
            placeholder="95"
            className="mt-1.5 w-28"
          />
        </Label>
        <Button type="submit" disabled={pending} size="sm">
          {tier ? "Save" : "Add tier"}
        </Button>
        {state.error && (
          <p className="w-full text-sm text-destructive">{state.error}</p>
        )}
      </form>
    </Card>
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
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            <Map className="size-3.5" />
          </span>
          Tour package
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Itinerary, highlights and group-size pricing for the public tour
          pages.
        </p>
      </div>

      <div className="space-y-2">
        <TourInfoForm productId={productId} info={tour.info} />
        {!tour.info && (
          <p className="text-xs text-muted-foreground">
            Itinerary stops and price tiers unlock after the first save.
          </p>
        )}
      </div>

      {tour.info && (
        <>
          <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <ListOrdered className="size-4 text-muted-foreground" />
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
                  <Button
                    type="submit"
                    variant="ghost"
                    size="xs"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 />
                    Delete stop
                  </Button>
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
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Users className="size-4 text-muted-foreground" />
              Price tiers ({tour.tiers.length})
            </h3>
            <p className="text-xs text-muted-foreground">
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
                  <Button
                    type="submit"
                    variant="ghost"
                    size="xs"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 />
                    Delete tier
                  </Button>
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
