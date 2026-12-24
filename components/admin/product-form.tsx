"use client";

import { useActionState, useState } from "react";

import {
  saveProduct,
  type ProductFormState,
} from "@/app/admin/(panel)/products/actions";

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
  images: string;
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: string;
}

const initialState: ProductFormState = { error: null };

const inputClass = "field";
const labelClass = "field-label";

export function ProductForm({
  airports,
  values,
}: {
  airports: ProductFormAirport[];
  values: ProductFormValues;
}) {
  const [category, setCategory] = useState(values.category);
  const action = saveProduct.bind(null, values.id);
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="max-w-3xl space-y-8">
      <section className="form-panel">
        <h2 className="text-lg font-semibold text-navy-900">Basics</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className={labelClass}>Name *</span>
            <input
              name="name"
              required
              defaultValue={values.name}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Slug (auto from name if blank)</span>
            <input
              name="slug"
              defaultValue={values.slug}
              placeholder="fast-track-departure-dps"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Badge (e.g. FAST TRACK)</span>
            <input
              name="badge"
              defaultValue={values.badge}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Category</span>
            <select
              name="category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className={inputClass}
            >
              <option value="AIRPORT_SERVICE">Airport Service</option>
              <option value="CAR_RENTAL">Car Rental</option>
              <option value="TOUR_PACKAGE">Tour Package</option>
              <option value="ACTIVITY">Activity</option>
            </select>
          </label>
          {category === "AIRPORT_SERVICE" && (
            <>
              <label className="block">
                <span className={labelClass}>Service type</span>
                <select
                  required
                  name="serviceType"
                  defaultValue={values.serviceType}
                  className={inputClass}
                >
                  <option value="" disabled>
                    Select a service
                  </option>
                  <option value="FAST_TRACK">Fast Track</option>
                  <option value="MEET_GREET">Meet & Greet</option>
                  <option value="LOUNGE">Lounge</option>
                  <option value="TRANSFER">Airport transfer</option>
                  <option value="BUNDLE">Bundle</option>
                  <option value="EVOA">eVOA</option>
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Airport</span>
                <select
                  name="airportId"
                  defaultValue={values.airportId}
                  className={inputClass}
                >
                  <option value="">— none —</option>
                  {airports.map((airport) => (
                    <option key={airport.id} value={airport.id}>
                      {airport.code} — {airport.city}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label className="block">
            <span className={labelClass}>Country (filter tab)</span>
            <input
              name="country"
              required
              defaultValue={values.country}
              placeholder="Indonesia"
              className={inputClass}
            />
          </label>
          <label className="block sm:col-span-2">
            <span className={labelClass}>Location label *</span>
            <input
              name="locationLabel"
              required
              defaultValue={values.locationLabel}
              placeholder="I Gusti Ngurah Rai International Airport, Bali, Indonesia"
              className={inputClass}
            />
          </label>
        </div>
      </section>

      <section className="form-panel">
        <h2 className="text-lg font-semibold text-navy-900">
          Pricing & booking rules
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <label className="block">
            <span className={labelClass}>
              {category === "CAR_RENTAL" ? "Car" : "Adult"} (USD) *
            </span>
            <input
              name="priceAdultUsd"
              type="number"
              step="0.01"
              min="0"
              required
              defaultValue={values.priceAdultUsd}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Child (USD)</span>
            <input
              name="priceChildUsd"
              type="number"
              step="0.01"
              min="0"
              required
              defaultValue={values.priceChildUsd}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Infant (USD)</span>
            <input
              name="priceInfantUsd"
              type="number"
              step="0.01"
              min="0"
              required
              defaultValue={values.priceInfantUsd}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Min advance (hours)</span>
            <input
              name="minAdvanceHours"
              type="number"
              min="0"
              required
              defaultValue={values.minAdvanceHours}
              className={inputClass}
            />
          </label>
        </div>
      </section>

      <section className="form-panel">
        <h2 className="text-lg font-semibold text-navy-900">Content</h2>
        <div className="mt-4 space-y-4">
          <label className="block">
            <span className={labelClass}>
              Short description * (card teaser)
            </span>
            <input
              name="shortDescription"
              required
              defaultValue={values.shortDescription}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>
              Description * (blank line = new paragraph)
            </span>
            <textarea
              name="description"
              rows={6}
              required
              defaultValue={values.description}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Inclusions (one per line)</span>
            <textarea
              name="inclusions"
              rows={5}
              defaultValue={values.inclusions}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Exclusions (one per line)</span>
            <textarea
              name="exclusions"
              rows={4}
              defaultValue={values.exclusions}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>
              Important information (one per line)
            </span>
            <textarea
              name="importantInfo"
              rows={4}
              defaultValue={values.importantInfo}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>
              Images — url|alt (one per line, first = cover)
            </span>
            <textarea
              name="images"
              rows={3}
              defaultValue={values.images}
              placeholder="/images/products/fasttrack-departure-lounge-dps.svg|VIP fast track departure"
              className={inputClass}
            />
          </label>
        </div>
      </section>

      <section className="form-panel">
        <h2 className="text-lg font-semibold text-navy-900">Visibility</h2>
        <div className="mt-4 flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={values.isActive}
              className="h-4 w-4 accent-sky-600"
            />
            Active (visible on site)
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              name="isFeatured"
              defaultChecked={values.isFeatured}
              className="h-4 w-4 accent-sky-600"
            />
            Featured (pinned first)
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            Sort order
            <input
              name="sortOrder"
              type="number"
              min="0"
              defaultValue={values.sortOrder}
              className="w-20 rounded-lg border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            />
          </label>
        </div>
      </section>

      {state.error && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950/50 dark:text-red-400"
        >
          {state.error}
        </p>
      )}

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="primary-action">
          {pending ? "Saving…" : values.id ? "Save changes" : "Create product"}
        </button>
      </div>
    </form>
  );
}
