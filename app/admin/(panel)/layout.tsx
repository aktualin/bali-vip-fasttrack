import { Suspense } from "react";

import { AdminIdentity } from "@/components/admin/admin-identity";
import { AdminShell } from "@/components/admin/admin-shell";
import { Toaster } from "@/components/ui/sonner";

import { signOutAdmin } from "./actions";

// Static chrome only — no session read in the layout itself, so it prerenders
// into the static shell (cacheComponents). The signed-in identity streams in
// behind its own <Suspense>, and pages read the session inside their own
// <Suspense> boundaries. Sidebar collapse/drawer state lives entirely in the
// client shell (plain useState — no cookies, no localStorage during prerender).
export default function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminShell
      signOutAction={signOutAdmin}
      identitySlot={
        <Suspense
          fallback={
            <span className="block h-3 w-28 animate-pulse rounded-full bg-muted" />
          }
        >
          <AdminIdentity />
        </Suspense>
      }
    >
      {children}
      <Toaster position="top-center" />
    </AdminShell>
  );
}
