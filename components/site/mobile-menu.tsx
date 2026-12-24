"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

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
 * Hamburger drawer for screens below `lg` (where the header nav is hidden).
 * Plain useState only — no dynamic API reads — so the closed state prerenders
 * safely under cacheComponents (same pattern as the admin shell drawer).
 * The open panel positions against the `relative` <header>: `top-full` puts
 * it exactly under the bar regardless of its h-16/h-19 responsive height.
 */
export function MobileMenu() {
  const [open, setOpen] = useState(false);

  // Escape closes the drawer (keyboard parity with the toggle button).
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((value) => !value)}
        className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200 text-navy-900 transition hover:border-blue-200 hover:bg-blue-50 lg:hidden"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden
        >
          {open ? (
            <path d="M6 6l12 12M18 6L6 18" />
          ) : (
            <path d="M4 7h16M4 12h16M4 17h16" />
          )}
        </svg>
      </button>
      {open && (
        <>
          {/* Tap-away backdrop; the bottom bar (same z, later in DOM) stays usable. */}
          <div
            className="fixed inset-0 z-40 bg-navy-950/20 lg:hidden"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-x-0 top-full z-50 border-b border-slate-200 bg-white px-4 pb-3 pt-1 shadow-[0_18px_36px_#0b1b3429] lg:hidden">
            <nav aria-label="Mobile">
              <ul className="divide-y divide-slate-100">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="block py-3 text-[15px] font-medium text-navy-900 transition hover:text-blue-600"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href="/cek-booking"
                    onClick={() => setOpen(false)}
                    className="block py-3 text-[15px] font-semibold text-blue-600"
                  >
                    My Booking
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </>
      )}
    </>
  );
}
