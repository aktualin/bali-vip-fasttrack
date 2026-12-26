import { Suspense } from "react";

import { AdminsPanel } from "@/components/admin/admins-panel";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPagination } from "@/components/admin/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminUsers } from "@/lib/admin-data";
import { TableSearch } from "@/components/admin/table-controls";
import {
  adminTableQuery,
  parsePage,
  parseParam,
  parsePerPage,
} from "@/lib/pagination";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function AdminAdminsPage(props: Props) {
  return (
    <div className="space-y-6">
      <Suspense
        fallback={
          <>
            <Skeleton className="h-10 w-52" />
            <Skeleton className="h-64 rounded-xl" />
          </>
        }
      >
        <AdminsManagement searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function AdminsManagement({ searchParams }: Props) {
  const session = await requireAdmin();
  const params = await searchParams;
  const page = parsePage(params.page);
  const perPage = parsePerPage(params.perPage);
  const search = parseParam(params.q)?.slice(0, 80);
  const query = adminTableQuery(perPage, { q: search });

  const { items: admins, total } = await getAdminUsers({
    page,
    perPage,
    search,
  });

  return (
    <>
      <AdminPageHeader
        title="Admin accounts"
        description="Everyone in this list can sign in to the admin panel and manage products and bookings."
      />

      <TableSearch
        pathname="/admin/admins"
        query={query}
        value={search ?? ""}
        placeholder="Search email or name…"
      />

      <AdminsPanel
        admins={admins.map((admin) => ({
          id: admin.id,
          email: admin.email,
          name: admin.name,
        }))}
        currentAdminId={session.user.id}
      />

      <AdminPagination
        page={page}
        perPage={perPage}
        total={total}
        pathname="/admin/admins"
        query={query}
        unitLabel="admins"
      />
    </>
  );
}
