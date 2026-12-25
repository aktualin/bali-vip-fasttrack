import { sharedMediaUrl } from "../lib/media-url";

/**
 * Seed-time image URL helper.
 *
 * Seeds run against a fresh DB and can't know the per-product Supabase key
 * (ids are generated at upsert time), and the local public/images files are
 * gone after the media migration. So every seeded ProductImage points at the
 * already-uploaded SHARED copy under images/shared/... which is stable and
 * public. Operator-added images (admin upload) still use per-product keys.
 *
 * Accepts either a legacy "/images/<rel>" string or a bare "<rel>" path.
 */
export function seedMediaUrl(pathOrUrl: string): string {
  const rel = pathOrUrl.replace(/^\/images\//, "").replace(/^\/+/, "");
  return sharedMediaUrl(rel);
}
