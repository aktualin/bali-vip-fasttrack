import { Suspense } from "react";

import { AddonsPanel } from "@/components/admin/addons-panel";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPagination } from "@/components/admin/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import {
  getAdminAddonGroupNames,
  getAdminAddonMasters,
} from "@/lib/admin-data";
import {
  adminTableQuery,
  parsePage,
  parseParam,
  parsePerPage,
} from "@/lib/pagination";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function AdminAddonsPage(props: Props) {
  // searchParams read inside Suspense (cacheComponents rule).
  return (
    <div className="space-y-6">
      <Suspense
        fallback={
          <>
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </>
        }
      >
        <MasterList searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function MasterList({ searchParams }: Props) {
  await requireAdmin();
  const params = await searchParams;
  const page = parsePage(params.page);
  const perPage = parsePerPage(params.perPage);
  const groupName = parseParam(params.group);
  const search = parseParam(params.q)?.slice(0, 80);
  const active =
    params.active === "active" || params.active === "inactive" ? params.active : "all";
  const editId = typeof params.edit === "string" ? params.edit : undefined;
  const mode = editId ? "edit" : params.new === "1" ? "new" : "none";

  const [{ items, total }, groups] = await Promise.all([
    getAdminAddonMasters({ page, perPage }, { groupName, search, active }),
    getAdminAddonGroupNames(),
  ]);
  const editing = mode === "edit" ? items.find((item) => item.id === editId) ?? null : null;
  const query = adminTableQuery(perPage, {
    group: groupName,
    q: search,
    active: active === "all" ? undefined : active,
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Add-ons master catalog"
        description="Define every add-on ONCE here, then paste them onto products from the product editor. A change to a master updates every product using it; per-product price overrides live on the product itself."
      />

      <AddonsPanel
        items={items}
        groups={groups}
        editing={editing}
        mode={editing ? "edit" : mode}
        filters={{ groupName, search, active }}
        query={query}
      />

      <AdminPagination
        page={page}
        perPage={perPage}
        total={total}
        pathname="/admin/add-ons"
        query={query}
        unitLabel="masters"
      />
    </div>
  );
}
