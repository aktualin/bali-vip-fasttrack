"use client";

import { useMemo, useState } from "react";

import { ProductCard, type ProductCardDTO } from "./product-card";

/** Client-side country tabs filtering over server-fetched product cards. */
export function CountryFilterTabs({ products }: { products: ProductCardDTO[] }) {
  const countries = useMemo(() => {
    const set = new Set(products.map((product) => product.country));
    return ["All", ...Array.from(set).sort()];
  }, [products]);

  const [active, setActive] = useState("All");

  const visible =
    active === "All"
      ? products
      : products.filter((product) => product.country === active);

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-2">
        {countries.map((country) => (
          <button
            key={country}
            type="button"
            onClick={() => setActive(country)}
            className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium transition ${
              active === country
                ? "border-sky-600 bg-sky-600 text-white"
                : "border-zinc-300 bg-white text-zinc-600 hover:border-sky-600 hover:text-sky-600"
            }`}
          >
            {country}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-500">
          No services available for this country yet.
        </p>
      ) : (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {visible.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
