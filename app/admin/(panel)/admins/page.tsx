import { Suspense } from "react";

import { AdminsPanel } from "@/components/admin/admins-panel";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminUsers } from "@/lib/admin-data";

export default function AdminAdminsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
      <AdminsManagement />
    </Suspense>
  );
}

async function AdminsManagement() {
  const session = await requireAdmin();
  const admins = await getAdminUsers();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        Admin accounts
      </h1>
      <p className="-mt-3 text-sm text-zinc-500 dark:text-zinc-400">
        Everyone in this list can sign in to the admin panel and manage
        products and bookings.
      </p>
      <AdminsPanel
        admins={admins.map((admin) => ({
          id: admin.id,
          email: admin.email,
          name: admin.name,
        }))}
        currentAdminId={session.user.id}
      />
    </div>
  );
}
