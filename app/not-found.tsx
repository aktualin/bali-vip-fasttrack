import Link from "next/link";

import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { MobileBottomBar } from "@/components/site/mobile-bottom-bar";

// Branded 404 with the same site chrome as the public pages (Next's default
// not-found is bare). Static only — no dynamic APIs, prerender-safe.
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-white pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-navy-900 sm:pb-0">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center">
        <p className="text-sm font-bold tracking-widest text-blue-600 uppercase">
          404
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          Page not found
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">
          The page you&rsquo;re looking for doesn&rsquo;t exist or has been
          moved.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="primary-action">
            Back home
          </Link>
          <Link
            href="/cari/airport-service"
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-5 text-sm font-semibold text-navy-900 transition hover:border-blue-200 hover:bg-blue-50"
          >
            Browse airport services
          </Link>
          <Link
            href="/cek-booking"
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-5 text-sm font-semibold text-navy-900 transition hover:border-blue-200 hover:bg-blue-50"
          >
            My Booking
          </Link>
        </div>
      </main>
      <SiteFooter />
      <MobileBottomBar />
    </div>
  );
}
