"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ServiceError({ retry }: { retry: () => void }) {
  return (
    <section role="alert" className="mx-auto max-w-xl px-5 py-16 text-center">
      <h1 className="text-xl font-semibold">We couldn’t load this page</h1>
      <p className="my-4 text-sm leading-6 text-muted-foreground">
        Try loading it again. If you already submitted a payment, check your
        booking status before paying again.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={() => retry()}>
          Try again
        </Button>
        <Button variant="outline" asChild>
          <Link href="/cek-booking">Check my booking</Link>
        </Button>
      </div>
    </section>
  );
}
