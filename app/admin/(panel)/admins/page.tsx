import { Suspense } from "react";

import { AdminsPanel } from "@/components/admin/admins-panel";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPagination } from "@/components/admin/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminUsers } from "@/lib/admin-data";
import { ADMIN_PER_PAGE, parsePage } from "@/lib/pagination";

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

  const { items: admins, total } = await getAdminUsers({
    page,
    perPage: ADMIN_PER_PAGE,
  });

  return (
    <>
      <AdminPageHeader
        title="Admin accounts"
        description="Everyone in this list can sign in to the admin panel and manage products and bookings."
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
        perPage={ADMIN_PER_PAGE}
        total={total}
        pathname="/admin/admins"
        unitLabel="admins"
      />
    </>
  );
}
