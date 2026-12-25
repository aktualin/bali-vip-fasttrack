"use client";

import { useActionState } from "react";
import { Plus, Tags, Trash2 } from "lucide-react";

import {
  deleteAddon,
  saveAddon,
  type AddonFormState,
} from "@/app/admin/(panel)/products/actions";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { Button } from "@/components/ui/button";
import {
  Card,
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

export interface AdminAddonRow {
  id: string;
  name: string;
  description: string | null;
  priceUsd: number;
  pricing: "PER_BOOKING" | "PER_PERSON";
  groupName: string | null;
  selectMode: "MULTIPLE" | "SINGLE";
  isActive: boolean;
  sortOrder: number;
}

interface AddonManagerProps {
  productId: string;
  addons: AdminAddonRow[];
}

const fieldLabel = "block text-xs font-medium text-muted-foreground";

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
    <Card size="sm">
      <form action={formAction} className="grid gap-3 sm:grid-cols-2 sm:items-end">
        <Label className={fieldLabel}>
          Name
          <Input
            name="name"
            required
            defaultValue={addon?.name ?? ""}
            placeholder="e.g. Extra stop photo session"
            className="mt-1.5 w-full"
          />
        </Label>
        <div className="sm:col-span-2">
          <RichTextEditor
            name="description"
            label="Description (optional)"
            defaultValue={addon?.description ?? ""}
          />
        </div>
        <Label className={fieldLabel}>
          Price (USD)
          <Input
            name="priceUsd"
            type="number"
            step="0.01"
            min="0"
            required
            defaultValue={addon?.priceUsd ?? ""}
            placeholder="15"
            className="mt-1.5 w-28"
          />
        </Label>
        <Label className={fieldLabel}>
          Applies
          <NativeSelect
            name="pricing"
            defaultValue={addon?.pricing ?? "PER_BOOKING"}
            className="mt-1.5 w-full"
          >
            <NativeSelectOption value="PER_BOOKING">
              Per booking
            </NativeSelectOption>
            <NativeSelectOption value="PER_PERSON">
              Per passenger
            </NativeSelectOption>
          </NativeSelect>
        </Label>
        <Label className={fieldLabel}>
          Group (optional)
          <Input
            name="groupName"
            defaultValue={addon?.groupName ?? ""}
            placeholder="e.g. Other Service, Airport Transfer"
            className="mt-1.5 w-full"
          />
        </Label>
        <Label className={fieldLabel}>
          {addon
            ? "Selection rule for the entire group"
            : "Selection rule for a new group"}
          <NativeSelect
            name="selectMode"
            defaultValue={addon?.selectMode ?? "MULTIPLE"}
            className="mt-1.5 w-full"
          >
            <NativeSelectOption value="MULTIPLE">
              Multiple services
            </NativeSelectOption>
            <NativeSelectOption value="SINGLE">Single service</NativeSelectOption>
          </NativeSelect>
        </Label>
        <div className="flex flex-wrap items-end gap-3 sm:col-span-2">
          <Label className={fieldLabel}>
            Order
            <Input
              name="sortOrder"
              type="number"
              min="0"
              defaultValue={addon?.sortOrder ?? 0}
              className="mt-1.5 w-24"
            />
          </Label>
          <Label className="flex items-center gap-1.5 pb-2 text-xs font-medium text-muted-foreground">
            <input
              name="isActive"
              type="checkbox"
              defaultChecked={addon?.isActive ?? true}
              className="size-4 accent-primary"
            />
            Active
          </Label>
          <Button type="submit" disabled={pending} size="sm">
            {addon ? (
              "Save"
            ) : (
              <>
                <Plus />
                Add
              </>
            )}
          </Button>
        </div>
        {state.error && (
          <p className="text-sm text-destructive sm:col-span-2">{state.error}</p>
        )}
      </form>
    </Card>
  );
}

/** Per-product add-on CRUD for the admin panel (dynamic priced extras). */
export function AddonManager({ productId, addons }: AddonManagerProps) {
  return (
    <section id="addons" className="space-y-3">
      <Card className="gap-0 py-0">
        <CardHeader className="flex-row items-center gap-2 border-b px-4 py-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            <Tags className="size-3.5" />
          </span>
          <div className="min-w-0">
            <CardTitle className="text-sm font-semibold">
              Add-ons ({addons.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Guests can add these services on the product page or at checkout,
              with unlimited quantities via −/+ buttons. Per passenger
              multiplies the chosen quantity by all adults, children and
              infants. Use per booking for a vehicle or a child seat. Prices
              are in USD.
            </CardDescription>
          </div>
        </CardHeader>
      </Card>

      {addons.map((addon) => (
        <div key={`${addon.id}-${addon.selectMode}`} className="space-y-1">
          <AddonForm productId={productId} addon={addon} />
          <form
            action={async () => {
              await deleteAddon(addon.id);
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
              Delete add-on
            </Button>
          </form>
        </div>
      ))}

      <AddonForm productId={productId} />
    </section>
  );
}
