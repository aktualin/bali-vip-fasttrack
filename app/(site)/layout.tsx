import type { ReactNode } from "react";

import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { MobileBottomBar } from "@/components/site/mobile-bottom-bar";

// Static chrome only — pages stream their dynamic parts inside <Suspense>.
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white pb-20 sm:pb-0 text-navy-900">
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
      <MobileBottomBar />
    </div>
  );
}
