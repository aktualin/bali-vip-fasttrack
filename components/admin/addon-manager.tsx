"use client";

import { useActionState } from "react";

import {
  deleteAddon,
  saveAddon,
  type AddonFormState,
} from "@/app/admin/(panel)/products/actions";

export interface AdminAddonRow {
  id: string;
  name: string;
  description: string | null;
  priceUsd: number;
  pricing: "PER_BOOKING" | "PER_PERSON";
  groupName: string | null;
  minQuantity: number;
  selectMode: "MULTIPLE" | "SINGLE";
  maxQuantity: number;
  isActive: boolean;
  sortOrder: number;
}

interface AddonManagerProps {
  productId: string;
  addons: AdminAddonRow[];
}

const inputClass = "field";

function AddonForm({
  productId,
  addon,
}: {
  productId: string;
  addon?: AdminAddonRow;
}) {
  const [state, formAction, pending] = useActionState<AddonFormState, FormData>(
    saveAddon.bind(null, productId, addon?.id),
    { error: null },
  );

  return (
    <form
      action={formAction}
      className="form-panel grid gap-4 sm:grid-cols-2 sm:items-end"
    >
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Name
        <input
          name="name"
          required
          defaultValue={addon?.name ?? ""}
          placeholder="e.g. Extra stop photo session"
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Description (optional)
        <input
          name="description"
          defaultValue={addon?.description ?? ""}
          placeholder="Shown under the name on the product page"
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Price (USD)
        <input
          name="priceUsd"
          type="number"
          step="0.01"
          min="0"
          required
          defaultValue={addon?.priceUsd ?? ""}
          placeholder="15"
          className={`mt-1 w-24 ${inputClass}`}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Applies
        <select
          name="pricing"
          defaultValue={addon?.pricing ?? "PER_BOOKING"}
          className={`mt-1 ${inputClass}`}
        >
          <option value="PER_BOOKING">Per booking</option>
          <option value="PER_PERSON">Per passenger</option>
        </select>
      </label>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Group (optional)
        <input
          name="groupName"
          defaultValue={addon?.groupName ?? ""}
          placeholder="e.g. Other Service, Airport Transfer"
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        {addon
          ? "Selection rule for the entire group"
          : "Selection rule for a new group"}
        <select
          name="selectMode"
          defaultValue={addon?.selectMode ?? "MULTIPLE"}
          className="field mt-1"
        >
          <option value="MULTIPLE">Multiple services</option>
          <option value="SINGLE">Single service</option>
        </select>
      </label>
      <label className="block text-xs font-medium text-zinc-600">
        Min quantity when selected
        <input
          name="minQuantity"
          type="number"
          min="1"
          max="99"
          required
          defaultValue={addon?.minQuantity ?? 1}
          className="field mt-1"
        />
      </label>
      <label className="block text-xs font-medium text-zinc-600">
        Max quantity
        <input
          name="maxQuantity"
          type="number"
          min="1"
          max="99"
          required
          defaultValue={addon?.maxQuantity ?? 10}
          className={`mt-1 w-24 ${inputClass}`}
        />
      </label>
      <div className="flex flex-wrap items-end gap-4 sm:col-span-2">
        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Order
          <input
            name="sortOrder"
            type="number"
            min="0"
            defaultValue={addon?.sortOrder ?? 0}
            className={`mt-1 max-w-24 ${inputClass}`}
          />
        </label>
        <label className="flex items-center gap-1.5 pt-5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <input
            name="isActive"
            type="checkbox"
            defaultChecked={addon?.isActive ?? true}
            className="h-4 w-4 accent-sky-600"
          />
          Active
        </label>
        <button type="submit" disabled={pending} className="primary-action">
          {addon ? "Save" : "Add"}
        </button>
      </div>
      {state.error && (
        <p className="text-xs text-red-600 sm:col-span-2">{state.error}</p>
      )}
    </form>
  );
}

/** Per-product add-on CRUD for the admin panel (dynamic priced extras). */
export function AddonManager({ productId, addons }: AddonManagerProps) {
  return (
    <section id="addons" className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          Add-ons ({addons.length})
        </h2>
        <p className="text-xs text-zinc-500">
          Guests can add these services on the product page or at checkout. Per
          passenger multiplies the selected quantity by all adults, children and
          infants. Use per booking for a vehicle or a child seat. Prices are in
          USD.
        </p>
      </div>

      {addons.map((addon) => (
        <div key={`${addon.id}-${addon.selectMode}`} className="space-y-1">
          <AddonForm productId={productId} addon={addon} />
          <form
            action={async () => {
              await deleteAddon(addon.id);
            }}
            className="flex justify-end"
          >
            <button
              type="submit"
              className="text-xs font-medium text-red-600 underline-offset-2 hover:underline"
            >
              Delete add-on
            </button>
          </form>
        </div>
      ))}

      <AddonForm productId={productId} />
    </section>
  );
}
