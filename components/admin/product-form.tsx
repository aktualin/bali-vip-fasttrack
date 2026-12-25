"use client";

import { useActionState, useState, type ComponentType, type ReactNode } from "react";
import {
  Car,
  DollarSign,
  Eye,
  FileText,
  Image as ImageIcon,
  Info,
  LayoutList,
  Map,
  Tags,
} from "lucide-react";

import {
  saveProduct,
  type ProductFormState,
} from "@/app/admin/(panel)/products/actions";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

export interface ProductFormAirport {
  id: string;
  code: string;
  city: string;
}

export interface ProductFormValues {
  id?: string;
  name: string;
  slug: string;
  category: string;
  serviceType: string;
  badge: string;
  airportId: string;
  locationLabel: string;
  country: string;
  priceAdultUsd: string;
  priceChildUsd: string;
  priceInfantUsd: string;
  minAdvanceHours: string;
  shortDescription: string;
  description: string;
  inclusions: string;
  exclusions: string;
  importantInfo: string;
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: string;
}

/*
 * Image-2 three-column builder:
 *  LEFT   sticky settings panel — the actual <form action={saveProduct}> with
 *         Basic info / Pricing / Status cards and the submit button.
 *  CENTER scrollable canvas — the Description card (fields associated to the
 *         left form via the HTML `form` attribute, which React's
 *         `new FormData(form)` collection includes) plus the manager sections
 *         the page passes in through `sections` (Images, Tour, Car, Add-ons —
 *         each one its OWN server-action form, so they must never be DOM
 *         descendants of the product <form>: nested <form> is invalid HTML).
 *  RIGHT  sticky "Elements" palette — pure anchor links to those sections.
 * Below xl the form's display:flex breaks down into a plain single-column
 * stack in source order: Basic Info → Description → sections (palette hidden).
 */

const FORM_ID = "product-form";
const initialState: ProductFormState = { error: null };
const fieldLabel = "block text-xs font-medium text-muted-foreground";

function PanelHeader({
  icon: Icon,
  title,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
}) {
  return (
    <CardHeader className="flex-row items-center gap-2 border-b px-4 py-3">
      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-3.5" />
      </span>
      <CardTitle className="text-sm font-semibold">{title}</CardTitle>
    </CardHeader>
  );
}

function ElementLink({
  href,
  icon: Icon,
  label,
  caption,
}: {
  href: string;
  icon: ComponentType<{ className?: string }>;
  label: string;
  caption?: string;
}) {
  return (
    <a
      href={href}
      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Icon className="size-3.5 shrink-0" />
      <span className="min-w-0">
        <span className="block truncate font-medium">{label}</span>
        {caption && (
          <span className="block text-[11px] text-muted-foreground/80">
            {caption}
          </span>
        )}
      </span>
    </a>
  );
}

export function ProductForm({
  airports,
  values,
  sections,
}: {
  airports: ProductFormAirport[];
  values: ProductFormValues;
  /** Category/manager blocks rendered by the page into the center canvas. */
  sections?: ReactNode;
}) {
  const [category, setCategory] = useState(values.category);
  const action = saveProduct.bind(null, values.id);
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <div className="flex flex-col items-start gap-6 xl:flex-row">
      {/* ---------------- LEFT — settings panel (the product form) --------- */}
      <form
        id={FORM_ID}
        action={formAction}
        className="w-full space-y-4 xl:sticky xl:top-6 xl:w-72 xl:shrink-0"
      >
        <Card id="section-basic" className="gap-0 py-0">
          <PanelHeader icon={Info} title="Basic Info" />
          <CardContent className="space-y-3 px-4 py-4">
            <Label className={fieldLabel}>
              Name *
              <Input
                name="name"
                required
                defaultValue={values.name}
                className="mt-1.5 w-full"
              />
            </Label>
            <Label className={fieldLabel}>
              Slug (auto from name if blank)
              <Input
                name="slug"
                defaultValue={values.slug}
                placeholder="fast-track-departure-dps"
                className="mt-1.5 w-full"
              />
            </Label>
            <Label className={fieldLabel}>
              Category
              <NativeSelect
                name="category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="mt-1.5 w-full"
              >
                <NativeSelectOption value="AIRPORT_SERVICE">
                  Airport Service
                </NativeSelectOption>
                <NativeSelectOption value="CAR_RENTAL">
                  Car Rental
                </NativeSelectOption>
                <NativeSelectOption value="TOUR_PACKAGE">
                  Tour Package
                </NativeSelectOption>
                <NativeSelectOption value="ACTIVITY">Activity</NativeSelectOption>
              </NativeSelect>
            </Label>
            {category === "AIRPORT_SERVICE" && (
              <>
                <Label className={fieldLabel}>
                  Service type
                  <NativeSelect
                    required
                    name="serviceType"
                    defaultValue={values.serviceType}
                    className="mt-1.5 w-full"
                  >
                    <NativeSelectOption value="" disabled>
                      Select a service
                    </NativeSelectOption>
                    <NativeSelectOption value="FAST_TRACK">
                      Fast Track
                    </NativeSelectOption>
                    <NativeSelectOption value="MEET_GREET">
                      Meet &amp; Greet
                    </NativeSelectOption>
                    <NativeSelectOption value="LOUNGE">Lounge</NativeSelectOption>
                    <NativeSelectOption value="TRANSFER">
                      Airport transfer
                    </NativeSelectOption>
                    <NativeSelectOption value="BUNDLE">Bundle</NativeSelectOption>
                    <NativeSelectOption value="EVOA">eVOA</NativeSelectOption>
                  </NativeSelect>
                </Label>
                <Label className={fieldLabel}>
                  Airport
                  <NativeSelect
                    name="airportId"
                    defaultValue={values.airportId}
                    className="mt-1.5 w-full"
                  >
                    <NativeSelectOption value="">— none —</NativeSelectOption>
                    {airports.map((airport) => (
                      <NativeSelectOption key={airport.id} value={airport.id}>
                        {airport.code} — {airport.city}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Label>
              </>
            )}
            <Label className={fieldLabel}>
              Badge (e.g. FAST TRACK)
              <Input
                name="badge"
                defaultValue={values.badge}
                className="mt-1.5 w-full"
              />
            </Label>
            <Label className={fieldLabel}>
              Country (filter tab)
              <Input
                name="country"
                required
                defaultValue={values.country}
                placeholder="Indonesia"
                className="mt-1.5 w-full"
              />
            </Label>
            <Label className={fieldLabel}>
              Location label *
              <Input
                name="locationLabel"
                required
                defaultValue={values.locationLabel}
                placeholder="I Gusti Ngurah Rai International Airport, Bali, Indonesia"
                className="mt-1.5 w-full"
              />
            </Label>
          </CardContent>
        </Card>

        <Card id="section-pricing" className="gap-0 py-0">
          <PanelHeader icon={DollarSign} title="Pricing" />
          <CardContent className="space-y-3 px-4 py-4">
            <Label className={fieldLabel}>
              {category === "CAR_RENTAL" ? "Car" : "Adult"} (USD) *
              <Input
                name="priceAdultUsd"
                type="number"
                step="0.01"
                min="0"
                required
                defaultValue={values.priceAdultUsd}
                className="mt-1.5 w-full"
              />
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <Label className={fieldLabel}>
                Child (USD)
                <Input
                  name="priceChildUsd"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  defaultValue={values.priceChildUsd}
                  className="mt-1.5 w-full"
                />
              </Label>
              <Label className={fieldLabel}>
                Infant (USD)
                <Input
                  name="priceInfantUsd"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  defaultValue={values.priceInfantUsd}
                  className="mt-1.5 w-full"
                />
              </Label>
            </div>
            <Label className={fieldLabel}>
              Min advance (hours)
              <Input
                name="minAdvanceHours"
                type="number"
                min="0"
                required
                defaultValue={values.minAdvanceHours}
                className="mt-1.5 w-full"
              />
            </Label>
          </CardContent>
        </Card>

        <Card id="section-visibility" className="gap-0 py-0">
          <PanelHeader icon={Eye} title="Status & visibility" />
          <CardContent className="space-y-3 px-4 py-4">
            <Label className="flex items-center gap-2 text-sm font-normal">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={values.isActive}
                className="size-4 accent-primary"
              />
              Active (visible on site)
            </Label>
            <Label className="flex items-center gap-2 text-sm font-normal">
              <input
                type="checkbox"
                name="isFeatured"
                defaultChecked={values.isFeatured}
                className="size-4 accent-primary"
              />
              Featured (pinned first)
            </Label>
            <Label className={fieldLabel}>
              Sort order
              <Input
                name="sortOrder"
                type="number"
                min="0"
                defaultValue={values.sortOrder}
                className="mt-1.5 w-24"
              />
            </Label>
            {state.error && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {state.error}
              </p>
            )}
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? "Saving…" : values.id ? "Save changes" : "Create product"}
            </Button>
          </CardContent>
        </Card>
      </form>

      {/* ---------------- CENTER — canvas --------------------------------- */}
      <div className="min-w-0 flex-1 space-y-6">
        <Card id="section-description" className="gap-0 py-0">
          <PanelHeader icon={FileText} title="Description" />
          <CardDescription className="px-4 pt-3 text-xs">
            The teaser and the long-form content shown on the public product
            page. These fields submit with the Basic Info form on the left.
          </CardDescription>
          <CardContent className="space-y-4 px-4 py-4">
            <Label className={fieldLabel}>
              Short description * (card teaser)
              <Input
                name="shortDescription"
                required
                defaultValue={values.shortDescription}
                form={FORM_ID}
                className="mt-1.5 w-full"
              />
            </Label>
            <RichTextEditor
              name="description"
              label="Description *"
              defaultValue={values.description}
              form={FORM_ID}
            />
            <Label className={fieldLabel}>
              Inclusions (one per line)
              <Textarea
                name="inclusions"
                rows={5}
                defaultValue={values.inclusions}
                form={FORM_ID}
                className="mt-1.5 w-full"
              />
            </Label>
            <Label className={fieldLabel}>
              Exclusions (one per line)
              <Textarea
                name="exclusions"
                rows={4}
                defaultValue={values.exclusions}
                form={FORM_ID}
                className="mt-1.5 w-full"
              />
            </Label>
            <Label className={fieldLabel}>
              Important information (one per line)
              <Textarea
                name="importantInfo"
                rows={4}
                defaultValue={values.importantInfo}
                form={FORM_ID}
                className="mt-1.5 w-full"
              />
            </Label>
          </CardContent>
        </Card>

        {sections}
      </div>

      {/* ---------------- RIGHT — Elements palette ------------------------ */}
      <aside className="hidden w-60 shrink-0 xl:sticky xl:top-6 xl:block">
        <Card className="gap-0 py-0">
          <PanelHeader icon={LayoutList} title="Elements" />
          <CardContent className="space-y-0.5 px-2 py-2">
            <ElementLink href="#section-basic" icon={Info} label="Basic Info" />
            <ElementLink
              href="#section-description"
              icon={FileText}
              label="Description"
            />
            {values.id && (
              <ElementLink
                href="#section-images"
                icon={ImageIcon}
                label="Images"
                caption="Upload · reorder · alt"
              />
            )}
            {values.id && values.category === "TOUR_PACKAGE" && (
              <ElementLink
                href="#tour"
                icon={Map}
                label="Tour package"
                caption="Stops & tiers: forms at the bottom"
              />
            )}
            {values.id && values.category === "CAR_RENTAL" && (
              <ElementLink
                href="#section-car"
                icon={Car}
                label="Car rental"
                caption="Specs & packages: + add at bottom"
              />
            )}
            {values.id && (
              <ElementLink
                href="#addons"
                icon={Tags}
                label="Add-ons"
                caption="New add-on form at the bottom"
              />
            )}
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
