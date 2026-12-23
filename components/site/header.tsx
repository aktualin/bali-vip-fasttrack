import Link from "next/link";

const NAV_LINKS = [
  { href: "/cari/airport-service", label: "Airport Service" },
  { href: "/car-rental", label: "Car Rental" },
  { href: "/tour-package", label: "Tour Package" },
  { href: "/activity", label: "Activities" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-600 text-lg font-bold text-white">
            B
          </span>
          <span className="text-sm font-semibold leading-tight tracking-tight sm:text-base">
            Bali VIP
            <span className="block text-[11px] font-medium uppercase tracking-widest text-sky-600 sm:text-xs">
              Fasttrack
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 hover:text-sky-600"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <span className="rounded-md border border-zinc-300 px-2 py-1 text-xs font-semibold text-zinc-600">
            USD
          </span>
          <Link
            href="/cek-booking"
            className="hidden rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 sm:block"
          >
            My Booking
          </Link>
        </div>
      </div>

      {/* Compact nav for small screens (bottom bar covers Home/Booking/Chat) */}
      <nav className="flex gap-1 overflow-x-auto border-t border-zinc-100 px-4 py-1.5 md:hidden">
        {NAV_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100"
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
