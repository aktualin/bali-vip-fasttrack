import "server-only";

import { redirect } from "next/navigation";

import { auth } from "@/auth";

/**
 * Data Access Layer guard for admin Server Components.
 *
 * Reads the session cookie, so under `cacheComponents` it must be called
 * inside a <Suspense> boundary (see app/admin/(panel)/page.tsx).
 * This is the authoritative check — the proxy only does an optimistic redirect.
 */
export async function requireAdmin() {
  const session = await auth();
  // Admin-only auth: the only accounts that exist are administrators, so
  // holding a session at all is sufficient. No other roles exist.
  if (!session?.user) {
    redirect("/admin/_/signin");
  }
  return session;
}
