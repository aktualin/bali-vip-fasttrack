// Server actions run outside a Next request in the Supabase test process.
// Only the two request-bound navigation effects are replaced.
export function redirect(path: string): never {
  throw new Error("redirect:" + path);
}

export function refresh() {}
