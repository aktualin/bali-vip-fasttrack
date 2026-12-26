"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";

import {
  attachAddon,
  detachAddon,
  reorderProductAddons,
  saveAddonMaster,
  setAddonPriceOverride,
  type AddonFormState,
} from "@/app/admin/(panel)/products/actions";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { SearchableSelect } from "@/components/searchable-select";
import type { AdminAddonMasterItem } from "@/lib/admin-data";
import { formatUsd } from "@/lib/format";

/**
 * Product editor "Add-ons" section — paste from the MASTER catalog.
 * Attached masters can be reordered and get an optional price override;
 * unattached ones come from a picker; quick-create saves a new master and
 * pastes it onto this product in one step.
 */

export interface AttachedAddon {
  masterId: string;
  priceUsd: number | null; // per-product override; null = master default
  sortOrder: number;
  master: AdminAddonMasterItem;
}

const inputClass = "field";
const smallLabel = "block text-xs font-medium text-zinc-600 dark:text-zinc-400";
const smallButton =
  "cursor-pointer rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800";

function QuickCreateForm({ productId }: { productId: string }) {
  const action = saveAddonMaster.bind(null, undefined, productId);
  const [state, formAction, pending] = useActionState<AddonFormState, FormData>(action, {
    error: null,
  });
  return (
    <form
      action={formAction}
      className="form-panel grid gap-4 border-dashed sm:grid-cols-2 sm:items-end"
    >
      <label className={smallLabel}>
        Name *
        <input name="name" required minLength={2} maxLength={120} placeholder="e.g. e-VOA pre-check" className={`mt-1 w-full ${inputClass}`} />
      </label>
      <label className={smallLabel}>
        Price (USD) *
        <input name="priceUsd" type="number" step="0.01" min="0" required placeholder="15" className={`mt-1 w-full ${inputClass}`} />
      </label>
      <div className="sm:col-span-2">
        <RichTextEditor name="description" label="Description (optional — rich text)" />
      </div>
      <label className={smallLabel}>
        Applies
        <SearchableSelect
          name="pricing"
          defaultValue="PER_BOOKING"
          options={[
            { value: "PER_BOOKING", label: "Per booking" },
            { value: "PER_PERSON", label: "Per passenger" },
          ]}
          ariaLabel="Applies"
          className="mt-1 w-full"
        />
      </label>
      <label className={smallLabel}>
        Group (optional)
        <input name="groupName" maxLength={80} placeholder="e.g. Extras" className={`mt-1 w-full ${inputClass}`} />
      </label>
      <label className={smallLabel}>
        Selection rule for the group
        <SearchableSelect
          name="selectMode"
          defaultValue="MULTIPLE"
          options={[
            { value: "MULTIPLE", label: "Multiple services" },
            { value: "SINGLE", label: "Single service" },
          ]}
          ariaLabel="Selection rule"
          className="mt-1 w-full"
        />
      </label>
      <label className={smallLabel}>
        Order
        <input name="sortOrder" type="number" min="0" max="9999" defaultValue={0} className={`mt-1 w-full ${inputClass}`} />
      </label>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <input name="isActive" type="checkbox" defaultChecked className="h-4 w-4 accent-sky-600" />
          Active in master catalog
        </label>
        <button type="submit" disabled={pending} className="primary-action">
          {pending ? "Saving…" : "Create master & paste on this product"}
        </button>
        {state.error && <p className="text-xs text-red-600">{state.error}</p>}
      </div>
    </form>
  );
}

export function ProductAddonAttach({
  productId,
  masters,
  attached,
}: {
  productId: string;
  masters: AdminAddonMasterItem[];
  attached: AttachedAddon[];
}) {
  const attachedIds = new Set(attached.map((row) => row.masterId));
  const candidates = masters.filter((master) => master.isActive && !attachedIds.has(master.id));
  const [picked, setPicked] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [busy, start] = useTransition();

  const attach = () => {
    if (!picked) return;
    start(async () => {
      await attachAddon(productId, picked);
      setPicked("");
    });
  };

  const move = (index: number, direction: -1 | 1) => {
    const ids = attached.map((row) => row.masterId);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    start(async () => {
      await reorderProductAddons(productId, ids);
    });
  };

  const remove = (masterId: string, name: string) => {
    if (!window.confirm(`Detach "${name}" from this product? Other products keep it.`)) return;
    start(async () => {
      await detachAddon(productId, masterId);
    });
  };

  return (
    <section id="addons" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Add-ons ({attached.length}) — pasted from the master catalog
          </h2>
          <p className="text-xs text-zinc-500">
            Guests tick these at checkout step 1. Price overrides are optional —
            blank uses the master default. Manage the catalog itself on the{" "}
            <Link href="/admin/add-ons" className="font-semibold text-sky-600 hover:underline">
              Add-ons master page
            </Link>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((open) => !open)}
          className={smallButton}
        >
          {showCreate ? "Close quick create" : "+ New master & paste"}
        </button>
      </div>

      {showCreate && <QuickCreateForm productId={productId} />}

      <ul className="space-y-2">
        {attached.map((row, index) => (
          <li
            key={row.masterId}
            className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950"
          >
            <span className="w-14 shrink-0 text-xs font-semibold text-zinc-400">
              #{index + 1}
            </span>
            <span className="min-w-40 flex-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {row.master.name}
              {row.master.groupName && (
                <span className="ml-2 text-xs font-normal text-zinc-400">
                  {row.master.groupName}
                  {row.master.selectMode === "SINGLE" ? " · single" : ""}
                </span>
              )}
              {!row.master.isActive && (
                <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                  hidden master
                </span>
              )}
            </span>
            <span className="text-xs text-zinc-500">
              master {formatUsd(row.master.priceUsd)}
              {row.priceUsd !== null && (
                <span className="ml-1 font-semibold text-sky-600">
                  → {formatUsd(row.priceUsd)}
                </span>
              )}
            </span>
            <form action={setAddonPriceOverride.bind(null, productId, row.masterId)} className="flex items-center gap-1">
              <input
                name="override"
                type="number"
                step="0.01"
                min="0"
                defaultValue={row.priceUsd ?? ""}
                placeholder="override $"
                className="field w-28 py-1 text-xs"
              />
              <button type="submit" disabled={busy} className={smallButton}>
                Save price
              </button>
            </form>
            <span className="flex gap-1">
              <button type="button" onClick={() => move(index, -1)} disabled={index === 0 || busy} className={smallButton} aria-label="Move up">
                ↑
              </button>
              <button type="button" onClick={() => move(index, 1)} disabled={index === attached.length - 1 || busy} className={smallButton} aria-label="Move down">
                ↓
              </button>
            </span>
            <button
              type="button"
              onClick={() => remove(row.masterId, row.master.name)}
              disabled={busy}
              className="cursor-pointer rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-500 transition hover:bg-red-50 disabled:opacity-40"
            >
              Detach
            </button>
          </li>
        ))}
        {attached.length === 0 && (
          <li className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
            No add-ons pasted on this product yet — pick one below (or create a
            new master).
          </li>
        )}
      </ul>

      {candidates.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
          <span className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
            Paste from master
          </span>
          <SearchableSelect
            value={picked}
            onChange={setPicked}
            placeholder="— choose an add-on —"
            searchPlaceholder="Search name or group…"
            ariaLabel="Paste from master"
            className="w-72"
            options={[
              { value: "", label: "— choose an add-on —" },
              ...candidates.map((master) => ({
                value: master.id,
                label: `${master.groupName ? `[${master.groupName}] ` : ""}${master.name} · ${formatUsd(master.priceUsd)} · ${master.pricing === "PER_PERSON" ? "per pax" : "per booking"} · ${master.linkedProducts} product${master.linkedProducts === 1 ? "" : "s"}`,
              })),
            ]}
          />
          <button type="button" onClick={attach} disabled={!picked || busy} className="primary-action">
            Attach
          </button>
        </div>
      )}
    </section>
  );
}
