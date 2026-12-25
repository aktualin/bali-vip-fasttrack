"use client";

import { useActionState, useState } from "react";
import { Bus, Car, Plus, Trash2 } from "lucide-react";

import {
  deleteCarPackage,
  saveCarPackage,
  saveCarProfile,
  type ProductFormState,
} from "@/app/admin/(panel)/products/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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

const fieldLabel = "block text-xs font-medium text-muted-foreground";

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
      <Card className="gap-0 py-0">
        <CardHeader className="flex-row items-center gap-2 border-b px-4 py-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            <Plus className="size-3.5" />
          </span>
          <CardTitle className="text-sm font-semibold">
            Rental packages (rate plans)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 px-4 py-4">
          {packages.map((pkg) => (
            <PackageForm key={pkg.id} productId={productId} pkg={pkg} />
          ))}
          <PackageForm productId={productId} pkg={null} />
        </CardContent>
      </Card>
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
    <Card className="gap-0 py-0">
      <form action={formAction}>
        <CardHeader className="flex-row items-center gap-2 border-b px-4 py-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            <Car className="size-3.5" />
          </span>
          <CardTitle className="text-sm font-semibold">Vehicle specs</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 px-4 py-4 sm:grid-cols-3">
          <Label className={fieldLabel}>
            City / destination
            <Input
              name="city"
              required
              defaultValue={profile?.city ?? ""}
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className={fieldLabel}>
            Area (sub-region)
            <Input
              name="area"
              required
              defaultValue={profile?.area ?? ""}
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className={fieldLabel}>
            Vehicle class (MPV, BUS…)
            <Input
              name="vehicleClass"
              required
              defaultValue={profile?.vehicleClass ?? ""}
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className={fieldLabel}>
            Transmission
            <NativeSelect
              name="transmission"
              defaultValue={profile?.transmission ?? "AUTOMATIC"}
              className="mt-1.5 w-full"
            >
              <NativeSelectOption value="AUTOMATIC">Automatic</NativeSelectOption>
              <NativeSelectOption value="MANUAL">Manual</NativeSelectOption>
            </NativeSelect>
          </Label>
          <Label className={fieldLabel}>
            Seats
            <Input
              name="seats"
              type="number"
              min={1}
              max={60}
              required
              defaultValue={profile?.seats ?? 7}
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className={fieldLabel}>
            Luggage
            <Input
              name="luggage"
              type="number"
              min={0}
              max={60}
              required
              defaultValue={profile?.luggage ?? 3}
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className={fieldLabel}>
            Fuel
            <Input
              name="fuel"
              defaultValue={profile?.fuel ?? ""}
              placeholder="Petrol / Diesel / Hybrid"
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className={`${fieldLabel} sm:col-span-2`}>
            Amenities (one per line)
            <Textarea
              name="amenities"
              rows={2}
              defaultValue={(profile?.amenities ?? []).join("\n")}
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className="flex items-end gap-2 pb-2 text-sm font-normal">
            <input
              type="checkbox"
              name="selfDriveAvailable"
              defaultChecked={profile?.selfDriveAvailable ?? true}
              className="size-4 accent-primary"
            />
            Self-drive (lepas kunci) available
          </Label>
          {state?.error && (
            <p className="text-sm text-destructive sm:col-span-3" role="alert">
              {state.error}
            </p>
          )}
          <div className="sm:col-span-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save vehicle specs"}
            </Button>
          </div>
        </CardContent>
      </form>
    </Card>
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
    <Card size="sm">
      <form action={formAction} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-6">
          <Label className={`${fieldLabel} sm:col-span-2`}>
            Package name
            <Input
              name="name"
              required
              defaultValue={pkg?.name ?? ""}
              placeholder="Standard / Half Day…"
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className={fieldLabel}>
            Driver option
            <NativeSelect
              name="driverOption"
              defaultValue={pkg?.driverOption ?? "WITH_DRIVER"}
              className="mt-1.5 w-full"
            >
              <NativeSelectOption value="WITH_DRIVER">
                With Driver
              </NativeSelectOption>
              <NativeSelectOption value="SELF_DRIVE">
                Self-drive
              </NativeSelectOption>
            </NativeSelect>
          </Label>
          <Label className={fieldLabel}>
            Hours / day
            <Input
              name="hoursPerDay"
              type="number"
              min={1}
              max={24}
              required
              defaultValue={pkg?.hoursPerDay ?? 10}
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className={fieldLabel}>
            Price / day (USD)
            <Input
              name="perDayUsd"
              type="number"
              step="0.01"
              min="0.01"
              required
              defaultValue={pkg?.perDayUsd ?? ""}
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className={fieldLabel}>
            Extra hour (USD)
            <Input
              name="extraHourUsd"
              type="number"
              step="0.01"
              min="0"
              required
              defaultValue={pkg?.extraHourUsd ?? 0}
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className={fieldLabel}>
            Sort order
            <Input
              name="sortOrder"
              type="number"
              min={0}
              defaultValue={pkg?.sortOrder ?? 0}
              className="mt-1.5 w-full"
            />
          </Label>
          <Label className="flex items-end gap-2 pb-2 text-sm font-normal">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={pkg?.isActive ?? true}
              className="size-4 accent-primary"
            />
            Active
          </Label>
        </div>
        {state?.error && (
          <p className="text-sm text-destructive" role="alert">
            {state.error}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" disabled={pending} size="xs">
            {pkg ? (
              <>
                <Bus />
                Save package
              </>
            ) : (
              <>
                <Plus />
                Add package
              </>
            )}
          </Button>
          {pkg && (
            <Button
              type="button"
              variant="destructive"
              size="xs"
              onClick={remove}
              disabled={deleting}
            >
              <Trash2 />
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
