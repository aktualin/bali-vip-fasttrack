import Link from "next/link";
import { serviceLinks } from "@/lib/bali-services";
import { Brand } from "./header";

const groups = [
  { title: "Airport services", links: serviceLinks },
  {
    title: "Information",
    links: [
      { href: "/page/about-us", label: "About us" },
      { href: "/page/privacy-policy", label: "Privacy policy" },
      { href: "/page/term-and-conditions", label: "Terms & conditions" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "/cek-booking", label: "My Booking" },
      { href: "/page/faq", label: "Help center" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-14 border-t bg-background text-foreground print:hidden">
      <div className="mx-auto max-w-[1232px] px-4 lg:px-7">
        <div className="grid grid-cols-2 gap-8 py-10 text-sm md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Brand />
            <p className="mt-3 max-w-64 leading-6 text-muted-foreground">
              Airport assistance and lounges at Ngurah Rai International
              Airport, Bali.
            </p>
          </div>
          {groups.map(({ title, links }) => (
            <div key={title}>
              <h3 className="mb-4 font-semibold">{title}</h3>
              <ul className="space-y-3 text-muted-foreground">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="underline-offset-4 hover:text-foreground hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap justify-between gap-2 border-t py-5 text-xs text-muted-foreground">
          <p>© 2026 Bali VIP Fasttrack</p>
          <p>Prices in USD · Payments in IDR via Xendit</p>
        </div>
      </div>
    </footer>
  );
}
