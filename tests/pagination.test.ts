import assert from "node:assert/strict";
import test from "node:test";

import {
  ADMIN_PAGE_SIZES,
  ADMIN_PER_PAGE,
  adminTableQuery,
  clampPage,
  pageHref,
  parsePage,
  parseParam,
  parsePerPage,
} from "../lib/pagination";

test("parsePerPage accepts only the listed sizes, default 5", () => {
  for (const size of ADMIN_PAGE_SIZES) assert.equal(parsePerPage(String(size)), size);
  assert.equal(parsePerPage(undefined), ADMIN_PER_PAGE);
  assert.equal(parsePerPage(""), ADMIN_PER_PAGE);
  assert.equal(parsePerPage("7"), ADMIN_PER_PAGE); // unlisted → fallback
  assert.equal(parsePerPage("0"), ADMIN_PER_PAGE);
  assert.equal(parsePerPage("-10"), ADMIN_PER_PAGE);
  assert.equal(parsePerPage("abc"), ADMIN_PER_PAGE);
  assert.equal(parsePerPage(["10", "20"]), 10); // first value wins
  assert.equal(ADMIN_PAGE_SIZES[0], 5); // spec: options start at 5…
  assert.equal(ADMIN_PAGE_SIZES.includes(ADMIN_PER_PAGE), true); // …default is 5
});

test("parseParam trims and drops empty/absent values", () => {
  assert.equal(parseParam(undefined), undefined);
  assert.equal(parseParam(""), undefined);
  assert.equal(parseParam("   "), undefined);
  assert.equal(parseParam(" seat "), "seat");
  assert.equal(parseParam(["a", "b"]), "a");
});

test("clampPage keeps a requested page inside the real page count", () => {
  assert.equal(clampPage(1, 0, 5), 1);
  assert.equal(clampPage(99, 12, 5), 3);
  assert.equal(clampPage(0, 12, 5), 1);
});

test("adminTableQuery omits the default perPage but keeps the rest", () => {
  assert.deepEqual(adminTableQuery(ADMIN_PER_PAGE, { q: "seat" }), {
    q: "seat",
    perPage: undefined,
  });
  assert.deepEqual(adminTableQuery(20, { q: "seat", status: "PENDING" }), {
    q: "seat",
    status: "PENDING",
    perPage: "20",
  });
});

test("pageHref preserves q + perPage and resets page 1", () => {
  const query = adminTableQuery(20, { q: "bvf-x" });
  assert.equal(pageHref("/admin/products", query), "/admin/products?q=bvf-x&perPage=20");
  assert.equal(
    pageHref("/admin/products", query, 3),
    "/admin/products?q=bvf-x&perPage=20&page=3",
  );
  assert.equal(pageHref("/admin/products", adminTableQuery(5, {}), 1), "/admin/products");
  // parsePage stays the single source for ?page=
  assert.equal(parsePage("4"), 4);
  assert.equal(parsePage("x"), 1);
});
