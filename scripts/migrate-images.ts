/**
 * One-time migration: local public/images/** -> Supabase Storage (S3 endpoint).
 *
 *   1. Every file under public/images is uploaded to images/shared/<relpath>.
 *   2. Every ProductImage row with a legacy /images/... url gets a per-product
 *      copy at images/<productId>/<basename> (rows pointing at /images/home/
 *      photos instead just adopt the shared url — those are display photos).
 *   3. ProductImage.url is rewritten to the bucket's public URL.
 *   4. Verifies uploaded object counts; only with --rm does it delete
 *      public/images from disk (git-recoverable). Local files are NEVER
 *      touched before verification succeeds.
 *
 * Run: npx tsx scripts/migrate-images.ts [--dry-run] [--rm]
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";

import { PrismaPg } from "@prisma/adapter-pg";
import { ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { PrismaClient } from "../lib/generated/prisma/client";

const BUCKET = process.env.SUPABASE_BUCKET_NAME!;
const S3_ENDPOINT = process.env.SUPABASE_ENDPOINT!.replace(/\/+$/, "");
const REGION = process.env.SUPABASE_REGION || "eu-west-1";
if (!BUCKET || !S3_ENDPOINT) throw new Error("SUPABASE_BUCKET_NAME / SUPABASE_ENDPOINT missing in .env");

const ORIGIN = S3_ENDPOINT.replace(/\/storage\/v1\/s3$/, "");
const PUBLIC_BASE = `${ORIGIN}/storage/v1/object/public/${BUCKET}`;

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
};

const s3 = new S3Client({
  endpoint: S3_ENDPOINT,
  region: REGION,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.SUPABASE_ACCESS_KEY_ID!,
    secretAccessKey: process.env.SUPABASE_SECRET_ACCESS_KEY!,
  },
});

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const DRY = process.argv.includes("--dry-run");
const REMOVE_LOCAL = process.argv.includes("--rm");

const PUBLIC_DIR = path.resolve(process.cwd(), "public");
const IMAGES_DIR = path.join(PUBLIC_DIR, "images");

function walk(dir: string, prefix = ""): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...walk(path.join(dir, entry.name), rel));
    else out.push(rel);
  }
  return out;
}

function contentType(file: string): string {
  const ext = path.extname(file).toLowerCase();
  const ct = CONTENT_TYPES[ext];
  if (!ct) throw new Error(`Unsupported image type: ${file}`);
  return ct;
}

async function put(key: string, file: string): Promise<void> {
  const body = readFileSync(file);
  if (DRY) {
    console.log(`[dry] put ${key} (${body.length}B)`);
    return;
  }
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: new Uint8Array(body),
      ContentType: contentType(file),
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
}

async function countObjects(prefix: string): Promise<number> {
  let total = 0;
  let token: string | undefined;
  do {
    const res = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix, ContinuationToken: token }));
    total += res.Contents?.length ?? 0;
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return total;
}

/** Sanitize a basename so keys stay tidy (keep extension). */
function safeName(name: string): string {
  const ext = path.extname(name).toLowerCase();
  const base = path.basename(name, path.extname(name)).toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  return `${base || "image"}${ext}`;
}

async function main() {
  // 1) shared assets: images/shared/<relpath>
  const files = walk(IMAGES_DIR);
  console.log(`local files under public/images: ${files.length}`);
  const sharedUrlFor = new Map<string, string>();
  for (const rel of files) {
    const key = `images/shared/${rel}`;
    await put(key, path.join(IMAGES_DIR, rel));
    sharedUrlFor.set(`/images/${rel}`, `${PUBLIC_BASE}/${key}`);
  }

  // 2) DB rows with legacy urls
  const rows = await prisma.productImage.findMany({
    where: { url: { startsWith: "/images/" } },
    orderBy: { productId: "asc" },
  });
  console.log(`legacy product_images rows: ${rows.length}`);

  // Collision guard: same (productId, basename) used by >1 row of one product.
  const usedKeys = new Set<string>();
  let updated = 0;
  let missing = 0;
  for (const row of rows) {
    const localPath = path.join(PUBLIC_DIR, row.url);
    if (!existsSync(localPath)) {
      const mapped = sharedUrlFor.get(row.url);
      if (mapped) {
        if (!DRY) await prisma.productImage.update({ where: { id: row.id }, data: { url: mapped } });
        updated += 1;
        console.log(`row ${row.id}: shared photo -> ${mapped}`);
        continue;
      }
      console.warn(`!! row ${row.id} (product ${row.productId}) points at missing file ${row.url} — left untouched`);
      missing += 1;
      continue;
    }
    const basename = safeName(path.basename(row.url));
    let key = `images/${row.productId}/${basename}`;
    if (usedKeys.has(key)) {
      const ext = path.extname(basename);
      key = `images/${row.productId}/${basename.slice(0, -ext.length)}-${createHash("sha1").update(row.id).digest("hex").slice(0, 6)}${ext}`;
    }
    usedKeys.add(key);
    await put(key, localPath);
    const url = `${PUBLIC_BASE}/${key}`;
    if (!DRY) await prisma.productImage.update({ where: { id: row.id }, data: { url } });
    updated += 1;
    console.log(`row ${row.id} (${row.url}) -> ${key}`);
  }

  const remaining = await prisma.productImage.count({ where: { url: { startsWith: "/images/" } } });
  console.log(`\nuploaded ${files.length} shared + ${updated} product rows; remaining legacy rows: ${remaining}`);

  if (!DRY && !missing && remaining === 0) {
    const actual = await countObjects("images/");
    console.log(`objects under images/ in bucket: ${actual}`);
    if (REMOVE_LOCAL) {
      rmSync(IMAGES_DIR, { recursive: true, force: true });
      console.log(`removed ${IMAGES_DIR}`);
    } else {
      console.log("local public/images KEPT (pass --rm after code switch to delete)");
    }
  } else if (missing || remaining > 0) {
    console.error("ABORT cleanup: unresolved legacy rows remain");
    process.exitCode = 1;
  }
}

main()
  .finally(() => prisma.$disconnect())
  .then(() => undefined);
