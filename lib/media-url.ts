/**
 * Supabase Storage URL helpers — safe in server AND client bundles (no SDK,
 * no secrets). lib/media.ts adds the server-only S3 client on top of this.
 *
 * Object layout inside the bucket (public-read):
 *   images/{productId}/{file}   product images (ProductImage.url = full public URL)
 *   images/shared/{rel}         hero / listing-fallback assets (ex-public/images)
 *
 * The bucket is PRIVATE-NAMED but PUBLIC: files are served from
 * https://<ref>.storage.supabase.co/storage/v1/object/public/<bucket>/<key>.
 */

/* NOTE: read process.env through STATIC member access only. Turbopack/webpack
   inline `process.env.NEXT_PUBLIC_*` into client bundles; a dynamic
   `process.env[name]` lookup survives as an empty runtime object in the
   browser, which made sharedMediaUrl() throw during hydration of client
   components (e.g. the home "Popular services" rail). */

/** Storage origin, e.g. https://<ref>.storage.supabase.co */
export function storageOrigin(): string {
  // Server (and scripts) have SUPABASE_ENDPOINT; the browser only sees NEXT_PUBLIC_*.
  const endpoint = process.env.SUPABASE_ENDPOINT;
  if (endpoint) return endpoint.replace(/\/storage\/v1\/s3\/?$/, "");
  const nextPublic = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (nextPublic) return nextPublic.replace(/\/+$/, "");
  // Last resort: derive from the public media base if configured.
  const base = process.env.NEXT_PUBLIC_SUPABASE_MEDIA_URL;
  if (base) return new URL(base).origin;
  return "";
}

/** Public object base for the images bucket (no trailing slash). */
export function mediaBase(): string {
  const configured = process.env.NEXT_PUBLIC_SUPABASE_MEDIA_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const origin = storageOrigin();
  const bucket = process.env.SUPABASE_BUCKET_NAME;
  if (origin && bucket) return `${origin}/storage/v1/object/public/${bucket}`;
  return "";
}

/** Full public URL for a bucket object key. */
export function mediaPublicUrl(key: string): string {
  const base = mediaBase();
  if (!base) {
    throw new Error(
      "mediaPublicUrl: set SUPABASE_ENDPOINT + SUPABASE_BUCKET_NAME (server) or NEXT_PUBLIC_SUPABASE_MEDIA_URL (client)",
    );
  }
  return `${base}/${key.replace(/^\/+/, "")}`;
}

/** Bucket-relative key for a shared (non-product) asset, e.g. "home/bali.webp". */
export function sharedImageKey(relPath: string): string {
  return `images/shared/${relPath.replace(/^\/+/, "")}`;
}

/** Full public URL for a shared asset, e.g. sharedMediaUrl("home/bali.webp"). */
export function sharedMediaUrl(relPath: string): string {
  return mediaPublicUrl(sharedImageKey(relPath));
}

/** Bucket-relative key for a product image. */
export function productImageKey(productId: string, filename: string): string {
  return `images/${productId}/${filename.replace(/^\/+/, "")}`;
}

/** Object key of a URL that lives in our bucket, else null. */
export function mediaKeyFromUrl(url: string): string | null {
  const base = mediaBase();
  if (base && url.startsWith(`${base}/`)) return url.slice(base.length + 1);
  const origin = storageOrigin();
  if (origin) {
    for (const prefix of [
      /\/storage\/v1\/object\/public\/[^/]+\//,
      /\/storage\/v1\/object\/[^/]+\//,
    ]) {
      const match = url.match(prefix);
      if (match && url.startsWith(origin) && (match.index ?? 0) > 0) {
        return url.slice((match.index ?? 0) + match[0].length);
      }
    }
  }
  return null;
}

/** True when a URL points at our Supabase bucket (safe to delete/clean up). */
export function isManagedMediaUrl(url: string): boolean {
  return mediaKeyFromUrl(url) !== null;
}
