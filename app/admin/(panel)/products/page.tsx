import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPagination } from "@/components/admin/pagination";
import { ProductRowActions } from "@/components/admin/product-row-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminProducts } from "@/lib/admin-data";
import { TableSearch } from "@/components/admin/table-controls";
import { formatUsd, humanizeEnum } from "@/lib/format";
import {
  adminTableQuery,
  parsePage,
  parseParam,
  parsePerPage,
} from "@/lib/pagination";
import { cn } from "@/lib/utils";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function AdminProductsPage(props: Props) {
  return (
    <div className="space-y-6">
      <Suspense
        fallback={
          <>
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-64 rounded-xl" />
          </>
        }
      >
        <ProductsList searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function ProductsList({ searchParams }: Props) {
  await requireAdmin();
  const params = await searchParams;
  const page = parsePage(params.page);
  const perPage = parsePerPage(params.perPage);
  const search = parseParam(params.q)?.slice(0, 80);
  const query = adminTableQuery(perPage, { q: search });
  const { items: products, total } = await getAdminProducts({
    page,
    perPage,
    search,
  });

  return (
    <>
      <AdminPageHeader
        title="Products"
        description="Services, cars, tours and activities in the catalog."
        actions={
          <Button asChild size="sm">
            <Link href="/admin/products/new">
              <Plus /> New Product
            </Link>
          </Button>
        }
      />

      <TableSearch
        pathname="/admin/products"
        query={query}
        value={search ?? ""}
        placeholder="Search product name or slug…"
      />

      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Airport</TableHead>
              <TableHead>From</TableHead>
              <TableHead>Bookings</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product) => (
              <TableRow key={product.id}>
                <TableCell className="max-w-72">
                  <Link
                    href={`/admin/products/${product.id}`}
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    {product.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {product.serviceType
                      ? humanizeEnum(product.serviceType)
                      : product.category}
                    {product.isFeatured ? " · ★ featured" : ""}
                  </p>
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {product.airport?.code ?? "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap font-medium">
                  {Number(product.priceAdultUsd) > 0
                    ? formatUsd(Number(product.priceAdultUsd))
                    : "Set rates"}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {product._count.bookings}
                </TableCell>
                <TableCell>
                  {Number(product.priceAdultUsd) === 0 ? (
                    <Badge
                      className={cn(
                        "rounded-md border-transparent text-[11px] uppercase tracking-wide shadow-none",
                        "bg-zinc-100 text-zinc-500",
                      )}
                    >
                      Unpriced
                    </Badge>
                  ) : product.isActive ? (
                    <Badge
                      className={cn(
                        "rounded-md border-transparent text-[11px] uppercase tracking-wide shadow-none",
                        "bg-emerald-100 text-emerald-700",
                      )}
                    >
                      Active
                    </Badge>
                  ) : (
                    <Badge
                      className={cn(
                        "rounded-md border-transparent text-[11px] uppercase tracking-wide shadow-none",
                        "bg-zinc-100 text-zinc-500",
                      )}
                    >
                      Inactive
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  <ProductRowActions
                    productId={product.id}
                    isActive={product.isActive}
                  />
                </TableCell>
              </TableRow>
            ))}
            {products.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  {search
                    ? "No products match your search."
                    : "No products yet — create your first service."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <AdminPagination
        page={page}
        perPage={perPage}
        total={total}
        pathname="/admin/products"
        query={query}
        unitLabel="products"
      />
    </>
  );
}
