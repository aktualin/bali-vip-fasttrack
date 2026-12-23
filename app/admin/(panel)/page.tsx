import { Suspense } from "react";

import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

export default function AdminPage() {
  // The dashboard reads the session cookie + database, so it must stream
  // in behind a <Suspense> boundary while the rest of the page prerenders
  // (cacheComponents). See node_modules/next/dist/docs authentication guide.
  return (
    <Suspense
      fallback={
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Loading dashboard…
        </p>
      }
    >
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  // Authoritative admin check — redirects to /admin/login when unauthenticated.
  const session = await requireAdmin();
  const [adminCount, recentAdmins] = await Promise.all([
    prisma.adminUser.count(),
    prisma.adminUser.findMany({
      select: { id: true, email: true, name: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Signed in as {session.user.email}
        </p>
      </div>

      <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Admin accounts
        </p>
        <p className="mt-1 text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
          {adminCount}
        </p>
      </section>

      <section className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <h2 className="border-b border-zinc-200 px-5 py-3 text-sm font-medium text-zinc-950 dark:border-zinc-800 dark:text-zinc-50">
          Recent admins
        </h2>
        {recentAdmins.length === 0 ? (
          <p className="px-5 py-4 text-sm text-zinc-500 dark:text-zinc-400">
            No admin accounts yet.
          </p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-900">
            {recentAdmins.map((admin) => (
              <li
                key={admin.id}
                className="flex items-center justify-between px-5 py-3 text-sm"
              >
                <span className="text-zinc-950 dark:text-zinc-50">
                  {admin.email}
                </span>
                {admin.name && (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {admin.name}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
