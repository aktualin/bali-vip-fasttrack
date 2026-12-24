import { auth } from "@/auth";

/**
 * Streams the signed-in admin's email into the sidebar footer.
 *
 * Reads the session cookie, so the layout must wrap this in its own
 * <Suspense> boundary (cacheComponents) — the layout itself stays static.
 * Never import this from a Client Component; it is rendered on the server
 * and passed to AdminShell as an RSC prop.
 */
export async function AdminIdentity() {
  const session = await auth();
  const label = session?.user?.email ?? session?.user?.name;
  if (!label) return null;
  return <>{label}</>;
}
