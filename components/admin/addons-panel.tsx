"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import {
  deleteAddon,
  saveAddon,
  type AddonFormState,
} from "@/app/admin/(panel)/products/actions";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import type { AdminAddonEdit, AdminAddonListItem } from "@/lib/admin-data";
import { formatUsd } from "@/lib/format";

type ProductOption = { id: string; name: string; category: string };
type EditingAddon = AdminAddonEdit;

const CATEGORIES = [
  { value: "", label: "All categories" },
  { value: "AIRPORT_SERVICE", label: "Airport service" },
  { value: "CAR_RENTAL", label: "Car rental" },
  { value: "TOUR_PACKAGE", label: "Tour package" },
  { value: "ACTIVITY", label: "Activity" },
];

const inputClass = "field";
const smallLabel =
  "block text-xs font-medium text-zinc-600 dark:text-zinc-400";

interface Filters {
  category?: string;
  productId?: string;
  active: "all" | "active" | "inactive";
  page: number;
}

function filterQuery(filters: Filters, extra: Record<string, string>) {
  const params = new URLSearchParams();
  if (filters.category) params.set("category", filters.category);
  if (filters.productId) params.set("product", filters.productId);
  if (filters.active !== "all") params.set("active", filters.active);
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  const qs = params.toString();
  return qs ? `/admin/add-ons?${qs}` : "/admin/add-ons";
}

function AddonEditForm({
  products,
  editing,
}: {
  products: { id: string; name: string }[];
  editing: {
    id: string;
    name: string;
    description: string | null;
    priceUsd: number;
    pricing: string;
    groupName: string | null;
    selectMode: string;
    isActive: boolean;
    sortOrder: number;
    productId: string;
  } | null;
}) {
  // Creating: the operator picks the product, and the bound action follows the
  // select. Editing: the product is pinned (moving an add-on between products
  // is not a real workflow; recreate instead).
  const [picked, setPicked] = useState(editing?.productId ?? products[0]?.id ?? "");
  const productId = editing ? editing.productId : picked;
  const [state, formAction, pending] = useActionState<AddonFormState, FormData>(
    saveAddon.bind(null, productId, editing?.id),
    { error: null },
  );

  return (
    <form
      key={editing?.id ?? "new"}
      action={formAction}
      className="form-panel grid gap-4 sm:grid-cols-2 sm:items-end"
    >
      <label className={smallLabel}>
        Product *
        <select
          name="productId"
          value={productId}
          onChange={(event) => setPicked(event.target.value)}
          disabled={Boolean(editing)}
          className={`mt-1 w-full ${inputClass}`}
        >
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </select>
      </label>
      <label className={smallLabel}>
        Name *
        <input
          name="name"
          required
          minLength={2}
          maxLength={120}
          defaultValue={editing?.name ?? ""}
          placeholder="e.g. Baby car seat"
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      <div className="sm:col-span-2">
        <RichTextEditor
          name="description"
          label="Description (optional — rich text)"
          defaultValue={editing?.description ?? ""}
        />
      </div>
      <label className={smallLabel}>
        Price (USD) *
        <input
          name="priceUsd"
          type="number"
          step="0.01"
          min="0"
          required
          defaultValue={editing?.priceUsd ?? ""}
          placeholder="15"
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      <label className={smallLabel}>
        Applies
        <select
          name="pricing"
          defaultValue={editing?.pricing ?? "PER_BOOKING"}
          className={`mt-1 w-full ${inputClass}`}
        >
          <option value="PER_BOOKING">Per booking</option>
          <option value="PER_PERSON">Per passenger</option>
        </select>
      </label>
      <label className={smallLabel}>
        Group (optional)
        <input
          name="groupName"
          maxLength={80}
          defaultValue={editing?.groupName ?? ""}
          placeholder="e.g. Other Service, Extras"
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      <label className={smallLabel}>
        Selection rule for the group
        <select
          name="selectMode"
          defaultValue={editing?.selectMode ?? "MULTIPLE"}
          className={`mt-1 w-full ${inputClass}`}
        >
          <option value="MULTIPLE">Multiple services</option>
          <option value="SINGLE">Single service</option>
        </select>
      </label>
      <label className={smallLabel}>
        Order
        <input
          name="sortOrder"
          type="number"
          min="0"
          max="9999"
          defaultValue={editing?.sortOrder ?? 0}
          className={`mt-1 w-full ${inputClass}`}
        />
      </label>
      <label className="flex items-center gap-2 pb-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
        <input
          name="isActive"
          type="checkbox"
          defaultChecked={editing?.isActive ?? true}
          className="h-4 w-4 accent-sky-600"
        />
        Active (visible to guests)
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="primary-action">
          {pending ? "Saving…" : editing ? "Save add-on" : "Create add-on"}
        </button>
        <Link href="/admin/add-ons" className="text-xs font-semibold text-zinc-500 hover:underline">
          Cancel
        </Link>
        {state.error && <p className="text-xs text-red-600">{state.error}</p>}
      </div>
    </form>
  );
}

export function AddonsPanel({
  items,
  products,
  editing,
  mode,
  filters,
}: {
  items: AdminAddonListItem[];
  products: ProductOption[];
  editing: EditingAddon | null;
  mode: "none" | "new" | "edit";
  filters: Filters;
}) {
  return (
    <div className="space-y-4">
      <form
        method="get"
        action="/admin/add-ons"
        className="form-panel flex flex-wrap items-end gap-3"
      >
        <label className={smallLabel}>
          Category
          <select
            name="category"
            defaultValue={filters.category ?? ""}
            className={`mt-1 w-44 ${inputClass}`}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className={smallLabel}>
          Product
          <select
            name="product"
            defaultValue={filters.productId ?? ""}
            className={`mt-1 w-56 ${inputClass}`}
          >
            <option value="">All products</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </label>
        <label className={smallLabel}>
          Status
          <select
            name="active"
            defaultValue={filters.active}
            className={`mt-1 w-32 ${inputClass}`}
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <button type="submit" className="primary-action">
          Filter
        </button>
        <Link
          href={filterQuery(filters, { new: "1" })}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            mode === "new"
              ? "bg-sky-600 text-white"
              : "border border-sky-600 text-sky-600 hover:bg-sky-50"
          }`}
        >
          + New add-on
        </Link>
      </form>

      {(mode === "new" || mode === "edit") && (
        <AddonEditForm
          products={products.map((p) => ({ id: p.id, name: p.name }))}
          editing={
            mode === "edit" && editing
              ? {
                  id: editing.id,
                  name: editing.name,
                  description: editing.description,
                  priceUsd: editing.priceUsd,
                  pricing: editing.pricing,
                  groupName: editing.groupName,
                  selectMode: editing.selectMode,
                  isActive: editing.isActive,
                  sortOrder: editing.sortOrder,
                  productId: editing.productId,
                }
              : null
          }
        />
      )}

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-100 text-xs uppercase tracking-wide text-zinc-400 dark:border-zinc-900">
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Add-on</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Applies</th>
              <th className="px-4 py-3 font-medium">Group</th>
              <th className="px-4 py-3 font-medium">Order</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
            {items.map((addon) => (
              <tr key={addon.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                <td className="max-w-52 truncate px-4 py-3 text-zinc-700 dark:text-zinc-300">
                  <Link
                    href={`/admin/products/${addon.product.id}#addons`}
                    className="text-sky-600 hover:underline"
                  >
                    {addon.product.name}
                  </Link>
                </td>
                <td className="max-w-64 truncate px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                  {addon.name}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-zinc-700 dark:text-zinc-300">
                  {formatUsd(addon.priceUsd)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-500">
                  {addon.pricing === "PER_PERSON" ? "Per passenger" : "Per booking"}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-500">
                  {addon.groupName
                    ? `${addon.groupName} (${addon.selectMode === "SINGLE" ? "single" : "multi"})`
                    : "—"}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-500">{addon.sortOrder}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      addon.isActive
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                        : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {addon.isActive ? "Active" : "Hidden"}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Link
                      href={filterQuery(filters, { edit: addon.id })}
                      className="text-xs font-semibold text-sky-600 hover:underline"
                    >
                      Edit
                    </Link>
                    <form
                      action={async () => {
                        await deleteAddon(addon.id);
                      }}
                    >
                      <button
                        type="submit"
                        className="text-xs font-medium text-red-600 underline-offset-2 hover:underline"
                      >
                        Delete
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-sm text-zinc-400">
                  No add-ons match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
