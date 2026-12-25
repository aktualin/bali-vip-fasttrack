/** Suspense fallback shared by the checkout pages (booking + payments). */
export function CheckoutSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-8 w-48 rounded bg-zinc-100" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="h-96 rounded-2xl bg-zinc-100" />
        <div className="h-64 rounded-2xl bg-zinc-100" />
      </div>
    </div>
  );
}
