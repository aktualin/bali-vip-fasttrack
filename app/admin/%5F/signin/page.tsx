import type { Metadata } from "next";
import Image from "next/image";

import { SignInForm } from "./signin-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Admin Sign In — Bali VIP Fasttrack",
};

// Fully static shell: no session read here, so cacheComponents prerenders it.
export default function AdminSignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-sm space-y-4">
        <Card>
          <CardHeader className="border-b py-5">
            <div className="flex items-center gap-3">
              <Image
                src="/brand/logo-emblem-128.png"
                alt=""
                width={128}
                height={115}
                className="h-9 w-auto"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-[-.02em]">
                  Bali VIP Fasttrack
                </p>
                <p className="mt-0.5 text-[10.5px] font-semibold tracking-[.18em] text-muted-foreground uppercase">
                  Admin portal
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="py-5">
            <CardTitle className="text-xl font-semibold tracking-tight">
              Sign in
            </CardTitle>
            <CardDescription className="mt-1.5 text-sm">
              Manage bookings, products, and administrators.
            </CardDescription>
            <SignInForm />
          </CardContent>
        </Card>
        <p className="text-center text-xs text-muted-foreground">
          Authorized staff only.
        </p>
      </div>
    </main>
  );
}
