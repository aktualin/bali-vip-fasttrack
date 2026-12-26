"use client";

import Link from "next/link";
import { useActionState, useTransition } from "react";
import { Plus } from "lucide-react";

import {
  deleteAddonMaster,
  saveAddonMaster,
  type AddonFormState,
} from "@/app/admin/(panel)/products/actions";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import {
  FilterSelect,
  TableSearch,
} from "@/components/admin/table-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/searchable-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminAddonMasterItem } from "@/lib/admin-data";
import { formatUsd } from "@/lib/format";
import { pageHref, type SearchParamValue } from "@/lib/pagination";
import { cn } from "@/lib/utils";

const PATHNAME = "/admin/add-ons";

interface Filters {
  groupName?: string;
  search?: string;
  active: "all" | "active" | "inactive";
}

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Hidden" },
];

function MasterForm({
  editing,
  cancelHref,
}: {
  editing: AdminAddonMasterItem | null;
  cancelHref: string;
}) {
  const action = saveAddonMaster.bind(null, editing?.id, undefined);
  const [state, formAction, pending] = useActionState<AddonFormState, FormData>(action, {
    error: null,
  });
  const fieldLabel = "text-xs font-medium text-muted-foreground";

  // Server-action form → every named control stays NATIVE (ui/Input,
  // SearchableSelect's hidden <select>, plain checkbox) per the form-data rule.
  return (
    <Card key={editing?.id ?? "new"} className="py-0">
      <form
        action={formAction}
        className="grid gap-4 p-5 sm:grid-cols-2 sm:items-end"
      >
        <Label className={fieldLabel}>
          Name *
          <Input
            name="name"
            required
            minLength={2}
            maxLength={120}
            defaultValue={editing?.name ?? ""}
            placeholder="e.g. Baby car seat"
            className="mt-1.5 w-full"
          />
        </Label>
        <Label className={fieldLabel}>
          Default price (USD) *
          <Input
            name="priceUsd"
            type="number"
            step="0.01"
            min="0"
            required
            defaultValue={editing?.priceUsd ?? ""}
            placeholder="15"
            className="mt-1.5 w-full"
          />
        </Label>
        <div className="sm:col-span-2">
          <RichTextEditor
            name="description"
            label="Description (optional — rich text)"
            defaultValue={editing?.description ?? ""}
          />
        </div>
        <Label className={fieldLabel}>
          Applies
          <SearchableSelect
            name="pricing"
            defaultValue={editing?.pricing ?? "PER_BOOKING"}
            options={[
              { value: "PER_BOOKING", label: "Per booking" },
              { value: "PER_PERSON", label: "Per passenger" },
            ]}
            ariaLabel="Applies"
            className="mt-1.5 w-full"
          />
        </Label>
        <Label className={fieldLabel}>
          Group heading (optional)
          <Input
            name="groupName"
            maxLength={80}
            defaultValue={editing?.groupName ?? ""}
            placeholder="e.g. Other Service, Airport Transfer"
            className="mt-1.5 w-full"
          />
        </Label>
        <Label className={fieldLabel}>
          Selection rule for the group
          <SearchableSelect
            name="selectMode"
            defaultValue={editing?.selectMode ?? "MULTIPLE"}
            options={[
              { value: "MULTIPLE", label: "Multiple services" },
              { value: "SINGLE", label: "Single service (radio)" },
            ]}
            ariaLabel="Selection rule"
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
            defaultValue={editing?.sortOrder ?? 0}
            className="mt-1.5 w-full"
          />
        </Label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <input
              name="isActive"
              type="checkbox"
              defaultChecked={editing?.isActive ?? true}
              className="size-4 accent-primary"
            />
            Active (available to paste on products)
          </label>
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "Saving…" : editing ? "Save master" : "Create master"}
          </Button>
          <Button asChild size="sm" variant="ghost" className="text-xs text-muted-foreground">
            <Link href={cancelHref}>Cancel</Link>
          </Button>
          {state.error && <p className="text-xs text-destructive">{state.error}</p>}
        </div>
      </form>
    </Card>
  );
}

export function AddonsPanel({
  items,
  groups,
  editing,
  mode,
  filters,
  query,
}: {
  items: AdminAddonMasterItem[];
  groups: string[];
  editing: AdminAddonMasterItem | null;
  mode: "none" | "new" | "edit";
  filters: Filters;
  /** Current URL filter bag (q/group/active/perPage) preserved by the islands. */
  query: Record<string, SearchParamValue>;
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
      {/* Live search + URL-pushing filter selects (same islands as every admin table). */}
      <div className="flex flex-wrap items-center gap-3">
        <TableSearch
          pathname={PATHNAME}
          query={query}
          value={filters.search ?? ""}
          placeholder="Search name, e.g. seat"
        />
        <FilterSelect
          pathname={PATHNAME}
          query={query}
          name="group"
          value={filters.groupName ?? ""}
          ariaLabel="Filter by group"
          options={[
            { value: "", label: "All groups" },
            ...groups.map((group) => ({ value: group, label: group })),
          ]}
        />
        <FilterSelect
          pathname={PATHNAME}
          query={query}
          name="active"
          value={filters.active === "all" ? "" : filters.active}
          ariaLabel="Filter by status"
          options={STATUS_OPTIONS}
        />
        <Button
          asChild
          size="sm"
          variant={mode === "new" ? "default" : "outline"}
          className="ml-auto"
        >
          <Link href={pageHref(PATHNAME, { ...query, new: "1" })}>
            <Plus />
            New master
          </Link>
        </Button>
      </div>

      {(mode === "new" || mode === "edit") && (
        <MasterForm editing={editing} cancelHref={pageHref(PATHNAME, query)} />
      )}

      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Add-on</TableHead>
              <TableHead>Group</TableHead>
              <TableHead>Default price</TableHead>
              <TableHead>Applies</TableHead>
              <TableHead>Dipakai</TableHead>
              <TableHead>Order</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="max-w-64 font-medium">
                  {item.name}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {item.groupName
                    ? `${item.groupName} (${item.selectMode === "SINGLE" ? "single" : "multi"})`
                    : "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatUsd(item.priceUsd)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                  {item.pricing === "PER_PERSON" ? "Per passenger" : "Per booking"}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {item.linkedProducts > 0
                    ? `${item.linkedProducts} produk`
                    : "belum ditempel"}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {item.sortOrder}
                </TableCell>
                <TableCell>
                  <Badge
                    className={cn(
                      "rounded-md border-transparent text-[11px] uppercase tracking-wide shadow-none",
                      item.isActive
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-zinc-100 text-zinc-500",
                    )}
                  >
                    {item.isActive ? "Active" : "Hidden"}
                  </Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <div className="flex items-center gap-3">
                    <Button asChild variant="ghost" size="xs" className="text-xs">
                      <Link href={pageHref(PATHNAME, { ...query, edit: item.id })}>
                        Edit
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={busy}
                      onClick={() => remove(item)}
                    >
                      Delete
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {items.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  No master add-ons match these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
