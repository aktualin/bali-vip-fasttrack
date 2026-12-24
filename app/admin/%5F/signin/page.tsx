import type { Metadata } from "next";
import Image from "next/image";

import { SignInForm } from "./signin-form";

export const metadata: Metadata = {
  title: "Admin Sign In — Bali VIP Fasttrack",
};

// Fully static shell: no session read here, so cacheComponents prerenders it.
export default function AdminSignInPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-white px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-ivory-100 via-ivory-100/40 to-transparent"
      />
      <div className="form-panel relative w-full max-w-sm">
        <div className="flex items-center gap-3">
          <Image
            src="/brand/logo-emblem-128.png"
            alt=""
            width={128}
            height={115}
            className="h-9 w-auto"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-[-.02em] text-navy-900">
              Bali VIP <span className="text-blue-600">Fasttrack</span>
            </p>
            <p className="text-[10.5px] font-semibold tracking-[.18em] text-zinc-400 uppercase">
              Admin portal
            </p>
          </div>
        </div>

        <h1 className="mt-8 text-2xl font-semibold tracking-tight text-navy-900">
          Sign in
        </h1>
        <p className="mt-1.5 text-sm text-zinc-500">
          Manage bookings, products, and administrators.
        </p>

        <SignInForm />
      </div>
      <p className="absolute bottom-6 text-xs text-zinc-400">
        Authorized staff only.
      </p>
    </main>
  );
}
