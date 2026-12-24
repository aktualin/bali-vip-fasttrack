import Image from "next/image";
import Link from "next/link";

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
    <header className="border-b border-slate-100 bg-white text-navy-900 print:hidden">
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
        <div className="flex items-center gap-6 text-sm font-medium">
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
          <Link
            href="/cek-booking"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold transition hover:border-blue-200 hover:bg-blue-50 sm:px-4 sm:py-2.5 sm:text-sm"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="hidden text-blue-600 sm:block"
              aria-hidden
            >
              <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4ZM15 6v12" />
            </svg>
            My Booking
          </Link>
        </div>
      </div>
    </header>
  );
}
