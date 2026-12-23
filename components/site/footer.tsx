import Link from "next/link";

const INFORMATION_LINKS = [
  { href: "/page/about-us", label: "About Us" },
  { href: "/page/faq", label: "FAQ" },
  { href: "/page/privacy-policy", label: "Privacy Policy" },
  { href: "/page/term-and-conditions", label: "Terms & Conditions" },
];

const PRODUCT_LINKS = [
  { href: "/cari/airport-service", label: "Airport Service" },
  { href: "/car-rental", label: "Car Rental" },
  { href: "/tour-package", label: "Tour Package" },
  { href: "/activity", label: "Activities" },
];

export function SiteFooter() {
  return (
    <footer className="bg-zinc-950 text-zinc-300">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-600 text-lg font-bold text-white">
              B
            </span>
            <span className="text-sm font-semibold text-white">
              Bali VIP Fasttrack
            </span>
          </div>
          <p className="mt-4 text-sm leading-6 text-zinc-400">
            Airport VIP services, transfers and travel essentials — booked in
            minutes, handled by experienced local teams.
          </p>
          <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Payment Partners
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {["Visa", "Mastercard", "PayPal", "Bank Transfer", "QRIS"].map(
              (partner) => (
                <span
                  key={partner}
                  className="rounded border border-zinc-700 px-2 py-1 text-xs text-zinc-300"
                >
                  {partner}
                </span>
              ),
            )}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
            Information
          </h3>
          <ul className="mt-4 space-y-2 text-sm">
            {INFORMATION_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="hover:text-white">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
            Products
          </h3>
          <ul className="mt-4 space-y-2 text-sm">
            {PRODUCT_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="hover:text-white">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
            Get in touch
          </h3>
          <ul className="mt-4 space-y-2 text-sm">
            <li>
              <Link href="/cek-booking" className="hover:text-white">
                Check my booking
              </Link>
            </li>
            <li className="text-zinc-400">Support: 24/7 via WhatsApp</li>
            <li className="text-zinc-400">Bali · Jakarta · Labuan Bajo</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-zinc-800">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 py-4 text-xs text-zinc-500 sm:flex-row">
          <p>© 2026 Bali VIP Fasttrack. All rights reserved.</p>
          <p>Prices displayed in USD.</p>
        </div>
      </div>
    </footer>
  );
}
