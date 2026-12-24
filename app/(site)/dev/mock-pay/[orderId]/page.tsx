import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { settleMockPayment } from "./actions";
import { formatIdr, formatUsd } from "@/lib/format";
import { getUsdIdrRate, usdToIdr } from "@/lib/fx";
import { mockPaymentsAllowed } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Simulated payment",
  robots: { index: false, follow: false },
};


interface Props {
  params: Promise<{ orderId: string }>;
}

/**
 * Development-only stand-in for the Midtrans Snap sheet. Reached via the
 * MOCK adapter's redirectUrl; lets a checkout be completed end-to-end
 * without real gateway keys. Never rendered in production.
 */
// The Payment row is request-time data: render it behind Suspense so the
// shell can prerender under cacheComponents (same pattern as /booking).
export default function MockPayPage(props: Props) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md animate-pulse px-4 py-12"><div className="h-96 rounded-2xl bg-zinc-100" /></div>}>
      <MockPayContent params={props.params} />
    </Suspense>
  );
}

async function MockPayContent({ params }: Props) {
  if (!mockPaymentsAllowed()) notFound();

  const { orderId } = await params;
  const payment = await prisma.payment.findUnique({
    where: { orderId },
    include: { booking: { select: { code: true, productName: true } } },
  });
  if (!payment || payment.provider !== "MOCK") notFound();

  // Runtime IDR estimate — money is stored USD-only.
  const amountIdr = usdToIdr(
    Number(payment.amountUsd),
    (await getUsdIdrRate()).rate,
  );
  const settlePaid = settleMockPayment.bind(null, orderId, "PAID");
  const settleFailed = settleMockPayment.bind(null, orderId, "FAILED");

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-6">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-700">
          Development · simulated gateway
        </p>
        <h1 className="mt-2 text-xl font-bold text-zinc-950">
          Mock payment sheet
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Stand-in for the Midtrans Snap sheet while sandbox keys are not
          configured. Nothing real is charged.
        </p>

        <dl className="mt-5 space-y-2 rounded-xl bg-white p-4 text-sm shadow-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-500">Order</dt>
            <dd className="font-mono text-xs font-semibold text-zinc-900">
              {payment.orderId}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-500">Booking</dt>
            <dd className="font-mono text-xs font-semibold text-zinc-900">
              {payment.booking.code}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-500">Service</dt>
            <dd className="text-right font-medium text-zinc-900">
              {payment.booking.productName}
            </dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-zinc-100 pt-2">
            <dt className="text-zinc-500">Total</dt>
            <dd className="text-right font-semibold text-zinc-900">
              {formatUsd(Number(payment.amountUsd))}
              <span className="block text-base font-bold text-emerald-700">
                {formatIdr(amountIdr)}
              </span>
            </dd>
          </div>
        </dl>

        <div className="mt-5 grid gap-2">
          <form action={settlePaid}>
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              Simulate successful payment
            </button>
          </form>
          <form action={settleFailed}>
            <button
              type="submit"
              className="w-full rounded-xl border border-red-200 bg-white py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50"
            >
              Simulate failed payment
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-[11px] text-zinc-500">
          <Link href={`/booking/${payment.booking.code}`} className="underline">
            Back to checkout
          </Link>
        </p>
      </div>
    </div>
  );
}
