"use client";

import { useActionState, useTransition } from "react";

import {
  deleteProductImage,
  reorderProductImages,
  saveProductImageAlt,
  uploadProductImages,
  type ImageManagerState,
} from "@/app/admin/(panel)/products/actions";

export interface AdminImage {
  id: string;
  url: string;
  alt: string | null;
}

const initial: ImageManagerState = { error: null };

const smallButton =
  "cursor-pointer rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800";
const dangerButton =
  "cursor-pointer rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-500 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40";

export function ImageManager({
  productId,
  images,
}: {
  productId: string;
  images: AdminImage[];
}) {
  const uploadAction = uploadProductImages.bind(null, productId);
  const [uploadState, formAction, pending] = useActionState(uploadAction, initial);
  const [busy, start] = useTransition();

  const move = (index: number, direction: -1 | 1) => {
    const ids = images.map((image) => image.id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    start(async () => {
      await reorderProductImages(productId, ids);
    });
  };

  const remove = (imageId: string) => {
    if (!window.confirm("Delete this image? The file is removed from storage too.")) {
      return;
    }
    start(async () => {
      await deleteProductImage(productId, imageId);
    });
  };

  return (
    <section className="form-panel">
      <h2 className="text-lg font-semibold text-navy-900">Images</h2>
      <p className="mt-1 text-sm text-zinc-500">
        Stored in Supabase Storage under <code>images/{productId}/</code>. The
        first image is the cover shown on cards. PNG / JPG / WEBP / GIF / SVG /
        AVIF, max 5&nbsp;MB each, up to 10 per product.
      </p>

      {images.length === 0 && (
        <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
          No images yet — upload at least one so the product looks complete on
          the site.
        </p>
      )}

      <ul className="mt-4 space-y-3">
        {images.map((image, index) => (
          <li
            key={image.id}
            className="flex gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.url}
              alt={image.alt ?? ""}
              className="h-20 w-28 shrink-0 rounded-lg bg-zinc-100 object-cover dark:bg-zinc-900"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-zinc-500">
                {index === 0 ? "Cover" : `#${index + 1}`}
              </p>
              <form
                action={saveProductImageAlt.bind(null, productId, image.id)}
                className="mt-1 flex gap-2"
              >
                <input
                  name="alt"
                  defaultValue={image.alt ?? ""}
                  placeholder="Alt text (describe the photo)"
                  className="field flex-1 text-sm"
                />
                <button type="submit" className={smallButton}>
                  Save alt
                </button>
              </form>
            </div>
            <div className="flex flex-col justify-between gap-1">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0 || busy}
                  className={smallButton}
                  aria-label="Move up"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === images.length - 1 || busy}
                  className={smallButton}
                  aria-label="Move down"
                >
                  ↓
                </button>
              </div>
              <button
                type="button"
                onClick={() => remove(image.id)}
                disabled={busy}
                className={dangerButton}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      <form action={formAction} className="mt-4 flex flex-wrap items-center gap-3">
        <input
          type="file"
          name="files"
          multiple
          required
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif"
          className="text-sm text-zinc-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-sky-600 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-sky-700"
        />
        <button type="submit" disabled={pending || busy} className="primary-action">
          {pending ? "Uploading…" : "Upload images"}
        </button>
      </form>
      {uploadState.error && (
        <p
          role="alert"
          className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950/50 dark:text-red-400"
        >
          {uploadState.error}
        </p>
      )}
    </section>
  );
}
