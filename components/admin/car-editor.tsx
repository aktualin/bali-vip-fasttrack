"use client";

import { useActionState, useState } from "react";

import {
  deleteCarPackage,
  saveCarPackage,
  saveCarProfile,
  type ProductFormState,
} from "@/app/admin/(panel)/products/actions";

export interface CarProfileRow {
  city: string;
  area: string;
  vehicleClass: string;
  seats: number;
  luggage: number;
  transmission: "AUTOMATIC" | "MANUAL";
  fuel: string | null;
  amenities: string[];
  selfDriveAvailable: boolean;
}

export interface CarPackageRow {
  id: string;
  name: string;
  driverOption: "WITH_DRIVER" | "SELF_DRIVE";
  hoursPerDay: number;
  perDayUsd: number;
  extraHourUsd: number;
  isActive: boolean;
  sortOrder: number;
}

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50";
const labelClass = "mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400";

/**
 * Admin editor for a car-rental product: vehicle specs (CarProfile) and its
 * rate plans (CarPackages). Every save calls updateTag(TAG_PRODUCTS) +
 * updateTag(`product:<slug>`) server-side so the public pages refresh.
 */
export function CarEditor({
  productId,
  profile,
  packages,
}: {
  productId: string;
  profile: CarProfileRow | null;
  packages: CarPackageRow[];
}) {
  return (
    <div className="space-y-6">
      <ProfileForm productId={productId} profile={profile} />
      <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          Rental packages (rate plans)
        </h2>
        <div className="mt-3 space-y-4">
          {packages.map((pkg) => (
            <PackageForm key={pkg.id} productId={productId} pkg={pkg} />
          ))}
          <PackageForm productId={productId} pkg={null} />
        </div>
      </div>
    </div>
  );
}

function ProfileForm({
  productId,
  profile,
}: {
  productId: string;
  profile: CarProfileRow | null;
}) {
  const [state, formAction, pending] = useActionState<
    ProductFormState,
    FormData
  >(saveCarProfile.bind(null, productId), { error: null });

  return (
    <form
      action={formAction}
      className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
    >
      <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
        Vehicle specs
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className={labelClass}>City / destination</span>
          <input
            name="city"
            required
            defaultValue={profile?.city ?? ""}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Area (sub-region)</span>
          <input
            name="area"
            required
            defaultValue={profile?.area ?? ""}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Vehicle class (MPV, BUS…)</span>
          <input
            name="vehicleClass"
            required
            defaultValue={profile?.vehicleClass ?? ""}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Transmission</span>
          <select
            name="transmission"
            defaultValue={profile?.transmission ?? "AUTOMATIC"}
            className={inputClass}
          >
            <option value="AUTOMATIC">Automatic</option>
            <option value="MANUAL">Manual</option>
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>Seats</span>
          <input
            name="seats"
            type="number"
            min={1}
            max={60}
            required
            defaultValue={profile?.seats ?? 7}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Luggage</span>
          <input
            name="luggage"
            type="number"
            min={0}
            max={60}
            required
            defaultValue={profile?.luggage ?? 3}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Fuel</span>
          <input
            name="fuel"
            defaultValue={profile?.fuel ?? ""}
            placeholder="Petrol / Diesel / Hybrid"
            className={inputClass}
          />
        </label>
        <label className="block sm:col-span-2">
          <span className={labelClass}>Amenities (one per line)</span>
          <textarea
            name="amenities"
            rows={2}
            defaultValue={(profile?.amenities ?? []).join("\n")}
            className={inputClass}
          />
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm text-zinc-700 dark:text-zinc-300">
          <input
            type="checkbox"
            name="selfDriveAvailable"
            defaultChecked={profile?.selfDriveAvailable ?? true}
            className="h-4 w-4 accent-blue-600"
          />
          Self-drive (lepas kunci) available
        </label>
      </div>
      {state?.error && (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="mt-3 rounded-md bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900"
      >
        {pending ? "Saving…" : "Save vehicle specs"}
      </button>
    </form>
  );
}

function PackageForm({
  productId,
  pkg,
}: {
  productId: string;
  pkg: CarPackageRow | null;
}) {
  const [state, formAction, pending] = useActionState<
    ProductFormState,
    FormData
  >(saveCarPackage.bind(null, productId, pkg?.id), { error: null });
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    if (!pkg) return;
    setDeleting(true);
    const result = await deleteCarPackage(pkg.id);
    if (result?.error) {
      window.alert(result.error);
      setDeleting(false);
    }
  }

  return (
    <form
      action={formAction}
      className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
    >
      <div className="grid gap-3 sm:grid-cols-6">
        <label className="block sm:col-span-2">
          <span className={labelClass}>Package name</span>
          <input
            name="name"
            required
            defaultValue={pkg?.name ?? ""}
            placeholder="Standard / Half Day…"
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Driver option</span>
          <select
            name="driverOption"
            defaultValue={pkg?.driverOption ?? "WITH_DRIVER"}
            className={inputClass}
          >
            <option value="WITH_DRIVER">With Driver</option>
            <option value="SELF_DRIVE">Self-drive</option>
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>Hours / day</span>
          <input
            name="hoursPerDay"
            type="number"
            min={1}
            max={24}
            required
            defaultValue={pkg?.hoursPerDay ?? 10}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Price / day (USD)</span>
          <input
            name="perDayUsd"
            type="number"
            step="0.01"
            min="0.01"
            required
            defaultValue={pkg?.perDayUsd ?? ""}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Extra hour (USD)</span>
          <input
            name="extraHourUsd"
            type="number"
            step="0.01"
            min="0"
            required
            defaultValue={pkg?.extraHourUsd ?? 0}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Sort order</span>
          <input
            name="sortOrder"
            type="number"
            min={0}
            defaultValue={pkg?.sortOrder ?? 0}
            className={inputClass}
          />
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm text-zinc-700 dark:text-zinc-300">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={pkg?.isActive ?? true}
            className="h-4 w-4 accent-blue-600"
          />
          Active
        </label>
      </div>
      {state?.error && (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {state.error}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900"
        >
          {pending ? "Saving…" : pkg ? "Save package" : "Add package"}
        </button>
        {pkg && (
          <button
            type="button"
            onClick={remove}
            disabled={deleting}
            className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
        )}
      </div>
    </form>
  );
}
