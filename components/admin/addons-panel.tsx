"use client";

import Link from "next/link";
import { useActionState, useTransition } from "react";

import {
  deleteAddonMaster,
  saveAddonMaster,
  type AddonFormState,
} from "@/app/admin/(panel)/products/actions";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import type { AdminAddonMasterItem } from "@/lib/admin-data";
import { formatUsd } from "@/lib/format";

const inputClass = "field";
const smallLabel = "block text-xs font-medium text-zinc-600 dark:text-zinc-400";

interface Filters {
  groupName?: string;
  search?: string;
  active: "all" | "active" | "inactive";
}

function filterQuery(filters: Filters, extra: Record<string, string>) {
  const params = new URLSearchParams();
  if (filters.groupName) params.set("group", filters.groupName);
  if (filters.search) params.set("q", filters.search);
  if (filters.active !== "all") params.set("active", filters.active);
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  const qs = params.toString();
  return qs ? `/admin/add-ons?${qs}` : "/admin/add-ons";
}

function MasterForm({ editing }: { editing: AdminAddonMasterItem | null }) {
  const action = saveAddonMaster.bind(null, editing?.id, undefined);
  const [state, formAction, pending] = useActionState<AddonFormState, FormData>(action, {
    error: null,
  });

  return (
    <form
      key={editing?.id ?? "new"}
      action={formAction}
      className="form-panel grid gap-4 sm:grid-cols-2 sm:items-end"
    >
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
      <label className={smallLabel}>
        Default price (USD) *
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
      <div className="sm:col-span-2">
        <RichTextEditor
          name="description"
          label="Description (optional — rich text)"
          defaultValue={editing?.description ?? ""}
        />
      </div>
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
        Group heading (optional)
        <input
          name="groupName"
          maxLength={80}
          defaultValue={editing?.groupName ?? ""}
          placeholder="e.g. Other Service, Airport Transfer"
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
          <option value="SINGLE">Single service (radio)</option>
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
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <input
            name="isActive"
            type="checkbox"
            defaultChecked={editing?.isActive ?? true}
            className="h-4 w-4 accent-sky-600"
          />
          Active (available to paste on products)
        </label>
        <button type="submit" disabled={pending} className="primary-action">
          {pending ? "Saving…" : editing ? "Save master" : "Create master"}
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
  groups,
  editing,
  mode,
  filters,
}: {
  items: AdminAddonMasterItem[];
  groups: string[];
  editing: AdminAddonMasterItem | null;
  mode: "none" | "new" | "edit";
  filters: Filters;
}) {
  const [busy, start] = useTransition();

  const remove = (item: AdminAddonMasterItem) => {
    const extra =
      item.linkedProducts > 0
        ? ` It is pasted on ${item.linkedProducts} product${item.linkedProducts === 1 ? "" : "s"} and will be detached from all of them. Existing bookings keep their snapshot.`
        : "";
    if (!window.confirm(`Delete master "${item.name}"?${extra}`)) return;
    start(async () => {
      await deleteAddonMaster(item.id);
    });
  };

  return (
    <div className="space-y-4">
      <form method="get" action="/admin/add-ons" className="form-panel flex flex-wrap items-end gap-3">
        <label className={smallLabel}>
          Search name
          <input
            name="q"
            defaultValue={filters.search ?? ""}
            placeholder="e.g. seat"
            className={`mt-1 w-48 ${inputClass}`}
          />
        </label>
        <label className={smallLabel}>
          Group
          <select name="group" defaultValue={filters.groupName ?? ""} className={`mt-1 w-48 ${inputClass}`}>
            <option value="">All groups</option>
            {groups.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </label>
        <label className={smallLabel}>
          Status
          <select name="active" defaultValue={filters.active} className={`mt-1 w-32 ${inputClass}`}>
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Hidden</option>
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
          + New master
        </Link>
      </form>

      {(mode === "new" || mode === "edit") && <MasterForm editing={editing} />}

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-100 text-xs uppercase tracking-wide text-zinc-400 dark:border-zinc-900">
              <th className="px-4 py-3 font-medium">Add-on</th>
              <th className="px-4 py-3 font-medium">Group</th>
              <th className="px-4 py-3 font-medium">Default price</th>
              <th className="px-4 py-3 font-medium">Applies</th>
              <th className="px-4 py-3 font-medium">Dipakai</th>
              <th className="px-4 py-3 font-medium">Order</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
            {items.map((item) => (
              <tr key={item.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                <td className="max-w-64 px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                  {item.name}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-500">
                  {item.groupName
                    ? `${item.groupName} (${item.selectMode === "SINGLE" ? "single" : "multi"})`
                    : "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-zinc-700 dark:text-zinc-300">
                  {formatUsd(item.priceUsd)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-500">
                  {item.pricing === "PER_PERSON" ? "Per passenger" : "Per booking"}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-500">
                  {item.linkedProducts > 0
                    ? `${item.linkedProducts} produk`
                    : "belum ditempel"}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-500">{item.sortOrder}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      item.isActive
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                        : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {item.isActive ? "Active" : "Hidden"}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Link
                      href={filterQuery(filters, { edit: item.id })}
                      className="text-xs font-semibold text-sky-600 hover:underline"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => remove(item)}
                      disabled={busy}
                      className="text-xs font-medium text-red-600 underline-offset-2 hover:underline disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-sm text-zinc-400">
                  No master add-ons match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
