import { looksLikeHtml, sanitizeRichHtml } from "@/lib/richtext";

/**
 * Renders a product description field safely on public pages.
 * - Rich HTML (saved by the Tiptap admin editor) → sanitized HTML.
 * - Legacy plain text → preserved line breaks (the old whitespace-pre-line
 *   convention), so no content migration is required.
 */
export function RichText({
  value,
  className,
}: {
  value: string | null | undefined;
  className?: string;
}) {
  if (!value) return null;
  if (looksLikeHtml(value)) {
    return (
      <div
        className={`rich-text ${className ?? ""}`.trim()}
        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(value) }}
      />
    );
  }
  return <p className={`whitespace-pre-line ${className ?? ""}`.trim()}>{value}</p>;
}
