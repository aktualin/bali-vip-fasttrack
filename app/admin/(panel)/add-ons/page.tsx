import { Suspense } from "react";

import { AddonsPanel } from "@/components/admin/addons-panel";
import { AdminPagination } from "@/components/admin/pagination";
import { requireAdmin } from "@/lib/auth-guard";
import {
  getAdminAddonGroupNames,
  getAdminAddonMasters,
} from "@/lib/admin-data";
import { ADMIN_PER_PAGE, parsePage } from "@/lib/pagination";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function AdminAddonsPage(props: Props) {
  // searchParams read inside Suspense (cacheComponents rule).
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Loading add-ons…</p>}>
      <MasterList searchParams={props.searchParams} />
    </Suspense>
  );
}

async function MasterList({ searchParams }: Props) {
  await requireAdmin();
  const params = await searchParams;
  const page = parsePage(params.page);
  const groupName = typeof params.group === "string" ? params.group : undefined;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 80) : undefined;
  const active =
    params.active === "active" || params.active === "inactive" ? params.active : "all";
  const editId = typeof params.edit === "string" ? params.edit : undefined;
  const mode = editId ? "edit" : params.new === "1" ? "new" : "none";

  const [{ items, total }, groups] = await Promise.all([
    getAdminAddonMasters({ page, perPage: ADMIN_PER_PAGE }, { groupName, search, active }),
    getAdminAddonGroupNames(),
  ]);
  const editing = mode === "edit" ? items.find((item) => item.id === editId) ?? null : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Add-ons master catalog
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Define every add-on ONCE here, then paste them onto products from the
          product editor. A change to a master updates every product using it;
          per-product price overrides live on the product itself.
        </p>
      </div>

      <AddonsPanel
        items={items}
        groups={groups}
        editing={editing}
        mode={editing ? "edit" : mode}
        filters={{ groupName, search, active }}
      />

      <AdminPagination
        page={page}
        perPage={ADMIN_PER_PAGE}
        total={total}
        pathname="/admin/add-ons"
        query={{
          group: groupName,
          q: search,
          active: active === "all" ? undefined : active,
        }}
        unitLabel="masters"
      />
    </div>
  );
}
