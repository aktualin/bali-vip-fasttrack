import { Suspense } from "react";

import { AddonsPanel } from "@/components/admin/addons-panel";
import { AdminPagination } from "@/components/admin/pagination";
import { requireAdmin } from "@/lib/auth-guard";
import {
  getAdminAddonById,
  getAdminAddons,
  getAdminProductOptions,
} from "@/lib/admin-data";
import { ADMIN_PER_PAGE, parsePage } from "@/lib/pagination";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function AdminAddonsPage(props: Props) {
  // searchParams read inside Suspense (cacheComponents rule).
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Loading add-ons…</p>}>
      <AddonsList searchParams={props.searchParams} />
    </Suspense>
  );
}

async function AddonsList({ searchParams }: Props) {
  await requireAdmin();
  const params = await searchParams;
  const page = parsePage(params.page);
  const category = typeof params.category === "string" ? params.category : undefined;
  const productId = typeof params.product === "string" ? params.product : undefined;
  const active =
    params.active === "active" || params.active === "inactive" ? params.active : "all";
  const editId = typeof params.edit === "string" ? params.edit : undefined;
  const mode = editId ? "edit" : params.new === "1" ? "new" : "none";

  const [{ items, total }, products, editing] = await Promise.all([
    getAdminAddons({ page, perPage: ADMIN_PER_PAGE }, { category, productId, active }),
    getAdminProductOptions(),
    editId ? getAdminAddonById(editId) : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Add-ons
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Every priced extra offered on the user checkout pages, across all
          products. Guests pick these at checkout step 1 — nothing here is
          hard-coded in the site.
        </p>
      </div>

      <AddonsPanel
        items={items}
        products={products}
        editing={mode === "edit" ? editing : null}
        mode={mode}
        filters={{ category, productId, active, page }}
      />

      <AdminPagination
        page={page}
        perPage={ADMIN_PER_PAGE}
        total={total}
        pathname="/admin/add-ons"
        query={{
          category,
          product: productId,
          active: active === "all" ? undefined : active,
        }}
        unitLabel="add-ons"
      />
    </div>
  );
}
