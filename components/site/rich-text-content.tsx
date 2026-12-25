/**
 * Client-safe sibling of components/site/rich-text.tsx for values that were
 * ALREADY sanitized server-side (e.g. add-on descriptions passed through
 * sanitizeRichHtml when building the DTO in lib/addon-catalog.ts). Renders
 * HTML directly; plain legacy text keeps its line breaks.
 */
export function RichTextContent({
  value,
  as = "div",
  className,
}: {
  value: string | null | undefined;
  as?: "div" | "p" | "span";
  className?: string;
}) {
  if (!value) return null;
  const Tag = as;
  if (/<[a-z][^>]*>/i.test(value)) {
    return <Tag className={className} dangerouslySetInnerHTML={{ __html: value }} />;
  }
  return <Tag className={`whitespace-pre-line ${className ?? ""}`.trim()}>{value}</Tag>;
}
