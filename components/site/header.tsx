import Image from "next/image";
import Link from "next/link";
import { Globe, Ticket } from "lucide-react";

import { Button } from "@/components/ui/button";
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
      <span>Bali VIP Fasttrack</span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="relative border-b bg-background text-foreground print:hidden">
      <div className="mx-auto flex h-16 max-w-[1232px] items-center justify-between gap-3 px-4 sm:h-19 lg:px-7">
        <Brand />
        <nav
          aria-label="Main"
          className="hidden items-center gap-1 text-sm font-medium text-muted-foreground lg:flex"
        >
          {[
            { href: "/cari/airport-service", label: "Airport services" },
            { href: "/car-rental", label: "Car Rental" },
            { href: "/tour-package", label: "Tour Package" },
            { href: "/activity", label: "Activities" },
            { href: "/page/about-us", label: "About us" },
            { href: "/page/faq", label: "Help center" },
          ].map((link) => (
            <Button
              key={link.href}
              asChild
              variant="ghost"
              size="sm"
              className="px-3 text-foreground/80 hover:text-foreground"
            >
              <Link href={link.href}>{link.label}</Link>
            </Button>
          ))}
        </nav>
        <div className="flex items-center gap-3 text-sm font-medium sm:gap-4">
          <span className="hidden items-center gap-1.5 text-xs text-muted-foreground xl:flex">
            <Globe className="size-4" />
            EN · USD
          </span>
          {/* sm+ only: on phones My Booking lives in the bottom bar and the
              drawer, so the tiny header keeps just the brand + hamburger. */}
          <Button
            asChild
            size="sm"
            className="hidden gap-2 rounded-full sm:inline-flex"
          >
            <Link href="/cek-booking">
              <Ticket className="size-4" />
              My Booking
            </Link>
          </Button>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
