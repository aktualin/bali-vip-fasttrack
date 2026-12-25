// NOTE: intentionally NOT `import "server-only"` — lib/addon-catalog.ts maps
// descriptions through sanitizeRichHtml at DTO-build time, and the pure
// booking-pricing unit suite imports addonOption in plain node. sanitize-html
// is side-effect-free JS, so it runs on server, in scripts and in tests.
// Client components must use components/site/rich-text-content.tsx (which does
// NOT import this module) so sanitize-html never reaches the client bundle.
import sanitizeHtml from "sanitize-html";

/**
 * Rich-text pipeline (paired with components/admin/rich-text-editor.tsx).
 *
 * Admin editors store clean Tiptap HTML in the same plain text columns; the
 * public renderer sanitizes before emitting HTML. Legacy content is still
 * plain text — looksLikeHtml() gates the switch so no backfill migration is
 * needed.
 */

export function looksLikeHtml(value: string): boolean {
  return /<[a-z][^>]*>/i.test(value);
}

export function sanitizeRichHtml(value: string): string {
  return sanitizeHtml(value, {
    allowedTags: [
      "p", "br", "strong", "em", "b", "i", "u", "s",
      "a", "ul", "ol", "li", "h2", "h3", "h4",
      "blockquote", "code", "hr",
    ],
    allowedAttributes: {
      // rel/target are re-injected by transformTags below; they must be in the
      // allowlist or sanitize-html strips them after the transform runs.
      a: ["href", "title", "rel", "target"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    disallowedTagsMode: "discard",
    transformTags: {
      // Tiptap emits data-* bookkeeping attributes; drop them. Links are
      // forced safe: noopen + noreferrer, and external targets never get
      // javascript: URLs (scheme allowlist above).
      a: (tagName, attribs) => ({
        tagName: "a",
        attribs: {
          ...attribs,
          rel: "noopener noreferrer",
          target: "_blank",
        },
      }),
    },
    nonTextTags: ["script", "style", "textarea", "option", "noscript"],
  });
}
