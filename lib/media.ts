import "server-only";
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

import { mediaBase, mediaKeyFromUrl, mediaPublicUrl } from "./media-url";

/**
 * Server-side Supabase Storage access via its S3-compatible endpoint.
 * Credentials come from .env (SUPABASE_ENDPOINT / _REGION / _ACCESS_KEY_ID /
 * _SECRET_ACCESS_KEY / _BUCKET_NAME). URLs rendered to browsers are built by
 * the helpers in lib/media-url.ts (bucket is public-read).
 */

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

const BUCKET = requiredEnv("SUPABASE_BUCKET_NAME");
const S3_ENDPOINT = requiredEnv("SUPABASE_ENDPOINT").replace(/\/+$/, "");
const REGION = process.env.SUPABASE_REGION || "eu-west-1";

let cachedClient: S3Client | null = null;
function client(): S3Client {
  if (!cachedClient) {
    cachedClient = new S3Client({
      endpoint: S3_ENDPOINT,
      region: REGION,
      forcePathStyle: true,
      credentials: {
        accessKeyId: requiredEnv("SUPABASE_ACCESS_KEY_ID"),
        secretAccessKey: requiredEnv("SUPABASE_SECRET_ACCESS_KEY"),
      },
    });
  }
  return cachedClient;
}

export const IMAGE_CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
};

export function contentTypeFor(filename: string): string | null {
  const dot = filename.lastIndexOf(".");
  return dot >= 0 ? IMAGE_CONTENT_TYPES[filename.slice(dot).toLowerCase()] ?? null : null;
}

/** Upload an image; returns the stored DB url (full public URL). */
export async function uploadImage(
  key: string,
  body: Uint8Array | Buffer,
  contentType: string,
): Promise<string> {
  await client().send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key.replace(/^\/+/, ""),
      Body: body,
      ContentType: contentType,
      // Immutable assets: keys change per upload; deletes remove the object.
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return mediaPublicUrl(key);
}

/** Delete a managed URL's object (no-op for foreign/local URLs). */
export async function deleteManagedImage(url: string): Promise<void> {
  const key = mediaKeyFromUrl(url);
  if (!key) return;
  try {
    await client().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
  } catch (error) {
    console.warn("[media] deleteManagedImage failed", key, error);
  }
}

export async function objectExists(key: string): Promise<boolean> {
  try {
    await client().send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    return true;
  } catch {
    return false;
  }
}

export async function listKeys(prefix: string): Promise<string[]> {
  const keys: string[] = [];
  let continuationToken: string | undefined;
  do {
    const res = await client().send(
      new ListObjectsV2Command({
        Bucket: BUCKET,
        Prefix: prefix.replace(/^\/+/, ""),
        ContinuationToken: continuationToken,
      }),
    );
    for (const obj of res.Contents ?? []) {
      if (obj.Key) keys.push(obj.Key);
    }
    continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (continuationToken);
  return keys;
}

export { mediaBase, mediaKeyFromUrl, mediaPublicUrl };
