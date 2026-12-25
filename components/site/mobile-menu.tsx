"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

// Same destinations as the desktop nav, plus My Booking (the header pill is
// sm-only; the bottom bar covers <sm but not the 640–1023px range).
const links = [
  { href: "/cari/airport-service", label: "Airport services" },
  { href: "/car-rental", label: "Car Rental" },
  { href: "/tour-package", label: "Tour Package" },
  { href: "/activity", label: "Activities" },
  { href: "/page/about-us", label: "About us" },
  { href: "/page/faq", label: "Help center" },
];

/**
 * Hamburger drawer for screens below `lg` (where the header nav is hidden),
 * on the shadcn Sheet (Radix Dialog): overlay tap-away, Escape and focus
 * trap come from the primitive, so no manual key handler is needed. The
 * closed state renders only the trigger button — plain useState, no dynamic
 * API reads — so it prerenders safely under cacheComponents.
 */
export function MobileMenu() {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Open menu"
          className="lg:hidden"
        >
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[85%] gap-0 p-0 sm:max-w-sm">
        <SheetHeader className="border-b">
          <SheetTitle>Menu</SheetTitle>
          <SheetDescription>
            Browse airport services, cars, tours and activities.
          </SheetDescription>
        </SheetHeader>
        <nav aria-label="Mobile" className="flex-1 overflow-y-auto p-2">
          <ul>
            {links.map((link) => (
              <li key={link.href}>
                <SheetClose asChild>
                  <Link
                    href={link.href}
                    className="block rounded-lg px-3 py-3 text-[15px] font-medium text-foreground transition hover:bg-muted"
                  >
                    {link.label}
                  </Link>
                </SheetClose>
              </li>
            ))}
            <li>
              <SheetClose asChild>
                <Link
                  href="/cek-booking"
                  className="block rounded-lg px-3 py-3 text-[15px] font-semibold text-primary transition hover:bg-muted"
                >
                  My Booking
                </Link>
              </SheetClose>
            </li>
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
