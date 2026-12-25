"use client";

import { useActionState, useTransition } from "react";
import { ArrowDown, ArrowUp, Image as ImageIcon, Trash2 } from "lucide-react";

import {
  deleteProductImage,
  reorderProductImages,
  saveProductImageAlt,
  uploadProductImages,
  type ImageManagerState,
} from "@/app/admin/(panel)/products/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface AdminImage {
  id: string;
  url: string;
  alt: string | null;
}

const initial: ImageManagerState = { error: null };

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
    <Card className="gap-0 py-0">
      <CardHeader className="flex-row items-center gap-2 border-b px-4 py-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
          <ImageIcon className="size-3.5" />
        </span>
        <div className="min-w-0">
          <CardTitle className="text-sm font-semibold">Images</CardTitle>
          <CardDescription className="text-xs">
            Stored in Supabase Storage under <code>images/{productId}/</code>.
            The first image is the cover shown on cards. PNG / JPG / WEBP / GIF
            / SVG / AVIF, max 5&nbsp;MB each, up to 10 per product.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 px-4 py-4">
        {images.length === 0 && (
          <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
            No images yet — upload at least one so the product looks complete
            on the site.
          </p>
        )}

        <ul className="space-y-3">
          {images.map((image, index) => (
            <li
              key={image.id}
              className="flex gap-3 rounded-xl border bg-transparent p-3"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.alt ?? ""}
                className="h-20 w-28 shrink-0 rounded-lg bg-muted object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted-foreground">
                  {index === 0 ? "Cover" : `#${index + 1}`}
                </p>
                <form
                  action={saveProductImageAlt.bind(null, productId, image.id)}
                  className="mt-1 flex gap-2"
                >
                  <Input
                    name="alt"
                    defaultValue={image.alt ?? ""}
                    placeholder="Alt text (describe the photo)"
                    className="flex-1"
                  />
                  <Button type="submit" variant="outline" size="xs">
                    Save alt
                  </Button>
                </form>
              </div>
              <div className="flex flex-col justify-between gap-1">
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    onClick={() => move(index, -1)}
                    disabled={index === 0 || busy}
                    aria-label="Move up"
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    onClick={() => move(index, 1)}
                    disabled={index === images.length - 1 || busy}
                    aria-label="Move down"
                  >
                    <ArrowDown />
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="xs"
                  onClick={() => remove(image.id)}
                  disabled={busy}
                >
                  <Trash2 />
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>

        <form
          action={formAction}
          className="flex flex-wrap items-center gap-3"
        >
          <input
            type="file"
            name="files"
            multiple
            required
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif"
            className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm text-muted-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 file:mr-3 file:inline-flex file:h-6 file:items-center file:rounded-md file:border-0 file:bg-primary file:px-3 file:text-xs file:font-medium file:text-primary-foreground"
          />
          <Button type="submit" disabled={pending || busy}>
            {pending ? "Uploading…" : "Upload images"}
          </Button>
        </form>
        {uploadState.error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {uploadState.error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
