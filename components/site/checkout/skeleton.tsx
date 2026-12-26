import { Skeleton } from "@/components/ui/skeleton";

/** Suspense fallback shared by the checkout pages (booking + payments). */
export function CheckoutSkeleton() {
  return (
    <div role="status" aria-label="Loading booking" className="mx-auto max-w-[1136px]">
      <Skeleton className="h-5 w-72 max-w-full" />
      <Skeleton className="mt-4 h-10 w-full max-w-md rounded-full" />
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-96 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  );
}
