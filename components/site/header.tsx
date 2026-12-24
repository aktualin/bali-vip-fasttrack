import Image from "next/image";
import Link from "next/link";

import { MobileMenu } from "./mobile-menu";

export function Brand() {
  return (
    <Link
      href="/"
      aria-label="Bali VIP Fasttrack"
      className="inline-flex shrink-0 items-center gap-2 text-[17px] font-bold tracking-[-.055em] sm:text-xl"
    >
      <Image
        src="/brand/logo-emblem-128.png"
        alt=""
        width={40}
        height={36}
        className="w-8 sm:w-10"
      />
      <span>
        Bali VIP <span className="text-blue-600">Fasttrack</span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="relative border-b border-slate-100 bg-white text-navy-900 print:hidden">
      <div className="mx-auto flex h-16 max-w-[1232px] items-center justify-between gap-3 px-4 sm:h-19 lg:px-7">
        <Brand />
        <nav
          aria-label="Main"
          className="hidden items-center gap-5 text-sm font-medium text-slate-600 lg:flex"
        >
          <Link href="/cari/airport-service">Airport services</Link>
          <Link href="/car-rental">Car Rental</Link>
          <Link href="/tour-package">Tour Package</Link>
          <Link href="/activity">Activities</Link>
          <Link href="/page/about-us">About us</Link>
          <Link href="/page/faq">Help center</Link>
        </nav>
        <div className="flex items-center gap-3 text-sm font-medium sm:gap-6">
          <span className="hidden items-center gap-2 text-slate-600 xl:flex">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden
            >
              <circle cx="12" cy="12" r="10" />
              <ellipse cx="12" cy="12" rx="4" ry="10" />
              <path d="M2 12h20" />
            </svg>{" "}
            EN · USD
          </span>
          {/* sm+ only: on phones My Booking lives in the bottom bar and the
              drawer, so the tiny header keeps just the brand + hamburger. */}
          <Link
            href="/cek-booking"
            className="hidden items-center gap-2 rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold transition hover:border-blue-200 hover:bg-blue-50 sm:inline-flex"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="text-blue-600"
              aria-hidden
            >
              <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4ZM15 6v12" />
            </svg>
            My Booking
          </Link>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
