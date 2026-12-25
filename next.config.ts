import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  allowedDevOrigins: ['webhook.balivipfasttrack.id'],
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // Admin image upload (server action multipart) — 5 MB per file, a few files at once.
      bodySizeLimit: "12mb",
    },
  },
  images: {
    // Product images are served from Supabase Storage (S3-compatible) public URLs
    // like https://<ref>.storage.supabase.co/storage/v1/object/public/<bucket>/...
    remotePatterns: [
      { protocol: "https", hostname: "*.storage.supabase.co" },
      { protocol: "https", hostname: "*.supabase.co" },
    ],
    // Admin-uploaded images may be SVG (fleet/illustration assets). The bucket is
    // trusted operator content only, so allow SVG through the optimizer with a
    // locked CSP instead of a blanket exception.
    dangerouslyAllowSVG: true,
    contentSecurityPolicy:
      "default-src 'self'; script-src 'none'; sandbox;",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
