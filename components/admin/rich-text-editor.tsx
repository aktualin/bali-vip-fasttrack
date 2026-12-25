"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useRef } from "react";

/**
 * Admin rich-text field (Tiptap). Submits clean HTML through a hidden input
 * of the given `name`, so it drops into the existing server-action forms
 * (formData.get(name)) without any plumbing changes. Rendered to visitors via
 * components/site/rich-text.tsx, which sanitizes the stored HTML.
 */
export function RichTextEditor({
  name,
  defaultValue,
  placeholder,
  label,
}: {
  name: string;
  defaultValue?: string | null;
  placeholder?: string;
  label?: string;
}) {
  const hidden = useRef<HTMLInputElement>(null);
  const initial = defaultValue ?? "";

  const editor = useEditor({
    // SSR-safe: the editor mounts only in the browser (admin forms are behind auth).
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        codeBlock: false,
        link: { openOnClick: false, autolink: true },
      }),
    ],
    content: initial,
    editorProps: {
      attributes: {
        class:
          "rich-text tiptap-surface min-h-32 px-3 py-2 text-sm outline-none",
      },
    },
    onUpdate: ({ editor: instance }) => {
      if (hidden.current) hidden.current.value = instance.getHTML();
    },
  });

  const setLink = () => {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const href = window.prompt("Link URL", previous ?? "https://");
    if (href === null) return;
    if (href === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };

  const button =
    "cursor-pointer rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800";

  return (
    <div>
      {label && <span className="field-label">{label}</span>}
      <div className="mt-1 overflow-hidden rounded-lg border border-zinc-300 focus-within:border-sky-500 focus-within:ring-1 focus-within:ring-sky-500 dark:border-zinc-700">
        <div className="flex flex-wrap gap-1 border-b border-zinc-200 bg-zinc-50 p-1.5 dark:border-zinc-800 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleBold().run()}
            aria-pressed={editor?.isActive("bold") ?? false}
            disabled={!editor}
            className={button}
          >
            <b>B</b>
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            aria-pressed={editor?.isActive("italic") ?? false}
            disabled={!editor}
            className={button}
          >
            <i>I</i>
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
            aria-pressed={editor?.isActive("underline") ?? false}
            disabled={!editor}
            className={button}
          >
            <u>U</u>
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            aria-pressed={editor?.isActive("heading", { level: 2 }) ?? false}
            disabled={!editor}
            className={button}
          >
            H2
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
            aria-pressed={editor?.isActive("heading", { level: 3 }) ?? false}
            disabled={!editor}
            className={button}
          >
            H3
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            aria-pressed={editor?.isActive("bulletList") ?? false}
            disabled={!editor}
            className={button}
          >
            • List
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            aria-pressed={editor?.isActive("orderedList") ?? false}
            disabled={!editor}
            className={button}
          >
            1. List
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            aria-pressed={editor?.isActive("blockquote") ?? false}
            disabled={!editor}
            className={button}
          >
            ❝
          </button>
          <button
            type="button"
            onClick={setLink}
            aria-pressed={editor?.isActive("link") ?? false}
            disabled={!editor}
            className={button}
          >
            Link
          </button>
          <span className="mx-1 border-l border-zinc-300 dark:border-zinc-700" />
          <button
            type="button"
            onClick={() => editor?.chain().focus().undo().run()}
            disabled={!editor?.can().undo()}
            className={button}
          >
            ↺
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().redo().run()}
            disabled={!editor?.can().redo()}
            className={button}
          >
            ↻
          </button>
        </div>
        <EditorContent editor={editor} />
        {placeholder && editor?.isEmpty && (
          <p className="pointer-events-none px-3 pb-2 text-xs text-zinc-400">
            {placeholder}
          </p>
        )}
      </div>
      {/* The submitted value: kept in sync by onUpdate. */}
      <input ref={hidden} type="hidden" name={name} defaultValue={initial} />
    </div>
  );
}
