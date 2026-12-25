import Link from "next/link";
import { Compass } from "lucide-react";

import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { MobileBottomBar } from "@/components/site/mobile-bottom-bar";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

// Branded 404 with the same site chrome as the public pages (Next's default
// not-found is bare). Static only — no dynamic APIs, prerender-safe.
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-foreground sm:pb-0">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-20">
        <Empty className="max-w-md">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Compass className="size-6" aria-hidden />
            </EmptyMedia>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              404
            </p>
            <EmptyTitle className="mt-1 text-2xl font-bold tracking-tight">
              Page not found
            </EmptyTitle>
            <EmptyDescription>
              The page you&rsquo;re looking for doesn&rsquo;t exist or has been
              moved.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="mt-4 flex-row justify-center gap-3">
            <Button asChild className="rounded-full">
              <Link href="/">Back home</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/cari/airport-service">Browse airport services</Link>
            </Button>
            <Button asChild variant="ghost" className="rounded-full">
              <Link href="/cek-booking">My Booking</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </main>
      <SiteFooter />
      <MobileBottomBar />
    </div>
  );
}
