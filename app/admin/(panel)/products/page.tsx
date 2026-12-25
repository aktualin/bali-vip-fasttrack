import Link from "next/link";
import { Suspense } from "react";

import { AdminPagination } from "@/components/admin/pagination";
import { ProductRowActions } from "@/components/admin/product-row-actions";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminProducts } from "@/lib/admin-data";
import { formatUsd, humanizeEnum } from "@/lib/format";
import { ADMIN_PER_PAGE, parsePage } from "@/lib/pagination";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function AdminProductsPage(props: Props) {
  return (
    <Suspense
      fallback={
        <p className="text-sm text-zinc-500">Loading products…</p>
      }
    >
      <ProductsList searchParams={props.searchParams} />
    </Suspense>
  );
}

async function ProductsList({ searchParams }: Props) {
  await requireAdmin();
  const params = await searchParams;
  const page = parsePage(params.page);
  const { items: products, total } = await getAdminProducts({
    page,
    perPage: ADMIN_PER_PAGE,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Products
        </h1>
        <Link
          href="/admin/products/new"
          className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700"
        >
          + New product
        </Link>
      </div>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-100 text-xs uppercase tracking-wide text-zinc-400 dark:border-zinc-900">
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Airport</th>
              <th className="px-4 py-3 font-medium">From</th>
              <th className="px-4 py-3 font-medium">Bookings</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
            {products.map((product) => (
              <tr key={product.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                <td className="max-w-72 px-4 py-3">
                  <Link
                    href={`/admin/products/${product.id}`}
                    className="font-medium text-zinc-900 hover:text-sky-600 dark:text-zinc-100"
                  >
                    {product.name}
                  </Link>
                  <p className="text-xs text-zinc-400">
                    {product.serviceType ? humanizeEnum(product.serviceType) : product.category}
                    {product.isFeatured ? " · ★ featured" : ""}
                  </p>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-zinc-500 dark:text-zinc-400">
                  {product.airport?.code ?? "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                  {Number(product.priceAdultUsd) > 0 ? formatUsd(Number(product.priceAdultUsd)) : "Set rates"}
                </td>
                <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400">
                  {product._count.bookings}
                </td>
                <td className="px-4 py-3">
                  {Number(product.priceAdultUsd) === 0 ? "Unpriced" : product.isActive ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold uppercase text-emerald-700">
                      Active
                    </span>
                  ) : (
                    <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold uppercase text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                      Inactive
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <ProductRowActions
                    productId={product.id}
                    isActive={product.isActive}
                  />
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-zinc-400">
                  No products yet — create your first service.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <AdminPagination
        page={page}
        perPage={ADMIN_PER_PAGE}
        total={total}
        pathname="/admin/products"
        unitLabel="products"
      />
    </div>
  );
}
