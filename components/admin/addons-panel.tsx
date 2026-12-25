"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import {
  deleteAddon,
  saveAddon,
  type AddonFormState,
} from "@/app/admin/(panel)/products/actions";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminAddonEdit, AdminAddonListItem } from "@/lib/admin-data";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

type ProductOption = { id: string; name: string; category: string };
type EditingAddon = AdminAddonEdit;

const CATEGORIES = [
  { value: "", label: "All categories" },
  { value: "AIRPORT_SERVICE", label: "Airport service" },
  { value: "CAR_RENTAL", label: "Car rental" },
  { value: "TOUR_PACKAGE", label: "Tour package" },
  { value: "ACTIVITY", label: "Activity" },
];

const fieldLabel = "text-xs font-medium text-muted-foreground";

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

/**
 * Create/edit form. It POSTs the saveAddon server action with native
 * FormData, so every control stays a native input/select carrying its
 * original `name` (productId, name, description, priceUsd, pricing,
 * groupName, selectMode, sortOrder, isActive) — no Radix Select here.
 */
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
      className="grid gap-4 sm:grid-cols-2 sm:items-end"
    >
      <Label className={fieldLabel}>
        Product *
        <NativeSelect
          name="productId"
          value={productId}
          onChange={(event) => setPicked(event.target.value)}
          disabled={Boolean(editing)}
          className="mt-1.5 w-full"
        >
          {products.map((product) => (
            <NativeSelectOption key={product.id} value={product.id}>
              {product.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Label>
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
      <div className="sm:col-span-2">
        <RichTextEditor
          name="description"
          label="Description (optional — rich text)"
          defaultValue={editing?.description ?? ""}
        />
      </div>
      <Label className={fieldLabel}>
        Price (USD) *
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
      <Label className={fieldLabel}>
        Applies
        <NativeSelect
          name="pricing"
          defaultValue={editing?.pricing ?? "PER_BOOKING"}
          className="mt-1.5 w-full"
        >
          <NativeSelectOption value="PER_BOOKING">Per booking</NativeSelectOption>
          <NativeSelectOption value="PER_PERSON">Per passenger</NativeSelectOption>
        </NativeSelect>
      </Label>
      <Label className={fieldLabel}>
        Group (optional)
        <Input
          name="groupName"
          maxLength={80}
          defaultValue={editing?.groupName ?? ""}
          placeholder="e.g. Other Service, Extras"
          className="mt-1.5 w-full"
        />
      </Label>
      <Label className={fieldLabel}>
        Selection rule for the group
        <NativeSelect
          name="selectMode"
          defaultValue={editing?.selectMode ?? "MULTIPLE"}
          className="mt-1.5 w-full"
        >
          <NativeSelectOption value="MULTIPLE">Multiple services</NativeSelectOption>
          <NativeSelectOption value="SINGLE">Single service</NativeSelectOption>
        </NativeSelect>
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
      <Label className="flex items-center gap-2 pb-1 text-xs font-medium text-muted-foreground">
        <input
          name="isActive"
          type="checkbox"
          defaultChecked={editing?.isActive ?? true}
          className="size-4 accent-primary"
        />
        Active (visible to guests)
      </Label>
      {state.error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive sm:col-span-2"
        >
          {state.error}
        </p>
      )}
      <div className="flex items-center gap-2 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : editing ? "Save add-on" : "Create add-on"}
        </Button>
        <Button asChild variant="ghost" size="sm" className="text-xs">
          <Link href="/admin/add-ons">Cancel</Link>
        </Button>
      </div>
    </form>
  );
}

function DeleteAddonDialog({ addon }: { addon: AdminAddonListItem }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="xs"
          className="text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 />
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <Trash2 />
          </AlertDialogMedia>
          <AlertDialogTitle>Delete “{addon.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes the add-on from the {addon.product.name} catalog.
            Existing bookings keep their stored snapshot, so guests are
            unaffected.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {/* Same server action as before, confirmed through the dialog. The
            form must live INSIDE the content (it renders in a portal). */}
        <form
          action={async () => {
            await deleteAddon(addon.id);
          }}
        >
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button type="submit" variant="destructive">
              Delete add-on
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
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
  // URL-driven open state (?new=1 / ?edit=id): the dialog is open while the
  // page says so, unless this exact target was dismissed client-side.
  const target =
    mode === "none"
      ? null
      : mode === "edit" && editing
        ? `edit:${editing.id}`
        : "new";
  const [dismissed, setDismissed] = useState<string | null>(null);
  const open = target !== null && dismissed !== target;

  const editingForm =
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
      : null;

  return (
    <div className="space-y-4">
      <Card className="px-4">
        <form method="get" action="/admin/add-ons" className="flex flex-wrap items-end gap-3">
          <Label className={fieldLabel}>
            Category
            <NativeSelect
              name="category"
              defaultValue={filters.category ?? ""}
              className="mt-1.5 w-44"
            >
              {CATEGORIES.map((c) => (
                <NativeSelectOption key={c.value} value={c.value}>
                  {c.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Label>
          <Label className={fieldLabel}>
            Product
            <NativeSelect
              name="product"
              defaultValue={filters.productId ?? ""}
              className="mt-1.5 w-56"
            >
              <NativeSelectOption value="">All products</NativeSelectOption>
              {products.map((product) => (
                <NativeSelectOption key={product.id} value={product.id}>
                  {product.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Label>
          <Label className={fieldLabel}>
            Status
            <NativeSelect
              name="active"
              defaultValue={filters.active}
              className="mt-1.5 w-32"
            >
              <NativeSelectOption value="all">All</NativeSelectOption>
              <NativeSelectOption value="active">Active</NativeSelectOption>
              <NativeSelectOption value="inactive">Inactive</NativeSelectOption>
            </NativeSelect>
          </Label>
          <Button type="submit" size="sm">
            Filter
          </Button>
          <Button asChild variant="outline" size="sm" className="ml-auto">
            <Link href={filterQuery(filters, { new: "1" })}>
              <Plus />
              New add-on
            </Link>
          </Button>
        </form>
      </Card>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && target) setDismissed(target);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingForm ? "Edit add-on" : "New add-on"}</DialogTitle>
            <DialogDescription>
              {editingForm
                ? "Changes apply to future checkouts only — booked add-ons are snapshotted."
                : "Priced extra offered at checkout step 1 for the selected product."}
            </DialogDescription>
          </DialogHeader>
          <AddonEditForm
            products={products.map((p) => ({ id: p.id, name: p.name }))}
            editing={editingForm}
          />
        </DialogContent>
      </Dialog>

      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Add-on</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Applies</TableHead>
              <TableHead>Group</TableHead>
              <TableHead>Order</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((addon) => (
              <TableRow key={addon.id}>
                <TableCell className="max-w-52 truncate">
                  <Link
                    href={`/admin/products/${addon.product.id}#addons`}
                    className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  >
                    {addon.product.name}
                  </Link>
                </TableCell>
                <TableCell className="max-w-64 truncate font-medium">
                  {addon.name}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {formatUsd(addon.priceUsd)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                  {addon.pricing === "PER_PERSON" ? "Per passenger" : "Per booking"}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {addon.groupName
                    ? `${addon.groupName} (${addon.selectMode === "SINGLE" ? "single" : "multi"})`
                    : "—"}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground tabular-nums">
                  {addon.sortOrder}
                </TableCell>
                <TableCell>
                  <Badge
                    className={cn(
                      "rounded-md border-transparent text-[11px] uppercase tracking-wide shadow-none",
                      addon.isActive
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-zinc-100 text-zinc-500",
                    )}
                  >
                    {addon.isActive ? "Active" : "Hidden"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button
                      asChild
                      variant="ghost"
                      size="xs"
                      className="text-xs"
                    >
                      <Link href={filterQuery(filters, { edit: addon.id })}>
                        Edit
                      </Link>
                    </Button>
                    <DeleteAddonDialog addon={addon} />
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
                  No add-ons match these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
