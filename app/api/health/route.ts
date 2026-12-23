// Public health check. Touches no runtime data, so under cacheComponents
// it prerenders as a static response at build time.
export async function GET() {
  return Response.json({ status: "ok" });
}
