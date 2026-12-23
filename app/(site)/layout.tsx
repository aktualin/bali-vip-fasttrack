import type { ReactNode } from "react";

import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { MobileBottomBar } from "@/components/site/mobile-bottom-bar";
import { WhatsAppButton } from "@/components/site/whatsapp-button";

// Static chrome only — pages stream their dynamic parts inside <Suspense>.
export default function SiteLayout({ children }: { children: ReactNode }) {
  const whatsappNumber = process.env.WHATSAPP_NUMBER ?? "";

  return (
    <div className="flex min-h-screen flex-col bg-white text-zinc-950">
      <SiteHeader />
      <div className="flex-1 pb-16 sm:pb-0">{children}</div>
      <SiteFooter />
      <MobileBottomBar whatsappNumber={whatsappNumber} />
      {whatsappNumber && <WhatsAppButton whatsappNumber={whatsappNumber} />}
    </div>
  );
}
