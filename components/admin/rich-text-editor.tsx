"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useRef } from "react";

import { Button } from "@/components/ui/button";

/**
 * Admin rich-text field (Tiptap). Submits clean HTML through a hidden input
 * of the given `name`, so it drops into the existing server-action forms
 * (formData.get(name)) without any plumbing changes. Rendered to visitors via
 * components/site/rich-text.tsx, which sanitizes the stored HTML.
 *
 * `form` (optional) is the HTML form-association attribute on the hidden
 * input — it lets the editor live inside a layout column that is NOT a DOM
 * descendant of its <form> (the image-2 builder grid). It changes nothing for
 * every existing in-form usage.
 */
export function RichTextEditor({
  name,
  defaultValue,
  placeholder,
  label,
  form,
}: {
  name: string;
  defaultValue?: string | null;
  placeholder?: string;
  label?: string;
  form?: string;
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

  return (
    <div>
      {label && (
        <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
          {label}
        </span>
      )}
      <div className="overflow-hidden rounded-xl border ring-1 ring-foreground/10 focus-within:ring-3 focus-within:ring-ring/50 dark:ring-0">
        <div className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 p-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => editor?.chain().focus().toggleBold().run()}
            aria-pressed={editor?.isActive("bold") ?? false}
            disabled={!editor}
            className="aria-pressed:bg-secondary aria-pressed:text-secondary-foreground"
          >
            <b>B</b>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            aria-pressed={editor?.isActive("italic") ?? false}
            disabled={!editor}
            className="aria-pressed:bg-secondary aria-pressed:text-secondary-foreground"
          >
            <i>I</i>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
            aria-pressed={editor?.isActive("underline") ?? false}
            disabled={!editor}
            className="aria-pressed:bg-secondary aria-pressed:text-secondary-foreground"
          >
            <u>U</u>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            aria-pressed={editor?.isActive("heading", { level: 2 }) ?? false}
            disabled={!editor}
            className="aria-pressed:bg-secondary aria-pressed:text-secondary-foreground"
          >
            H2
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
            aria-pressed={editor?.isActive("heading", { level: 3 }) ?? false}
            disabled={!editor}
            className="aria-pressed:bg-secondary aria-pressed:text-secondary-foreground"
          >
            H3
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            aria-pressed={editor?.isActive("bulletList") ?? false}
            disabled={!editor}
            className="aria-pressed:bg-secondary aria-pressed:text-secondary-foreground"
          >
            • List
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            aria-pressed={editor?.isActive("orderedList") ?? false}
            disabled={!editor}
            className="aria-pressed:bg-secondary aria-pressed:text-secondary-foreground"
          >
            1. List
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            aria-pressed={editor?.isActive("blockquote") ?? false}
            disabled={!editor}
            className="aria-pressed:bg-secondary aria-pressed:text-secondary-foreground"
          >
            ❝
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={setLink}
            aria-pressed={editor?.isActive("link") ?? false}
            disabled={!editor}
            className="aria-pressed:bg-secondary aria-pressed:text-secondary-foreground"
          >
            Link
          </Button>
          <span className="mx-1 h-4 w-px bg-border" />
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => editor?.chain().focus().undo().run()}
            disabled={!editor?.can().undo()}
            aria-label="Undo"
          >
            ↺
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => editor?.chain().focus().redo().run()}
            disabled={!editor?.can().redo()}
            aria-label="Redo"
          >
            ↻
          </Button>
        </div>
        <EditorContent editor={editor} />
        {placeholder && editor?.isEmpty && (
          <p className="pointer-events-none px-3 pb-2 text-xs text-muted-foreground">
            {placeholder}
          </p>
        )}
      </div>
      {/* The submitted value: kept in sync by onUpdate. */}
      <input
        ref={hidden}
        type="hidden"
        name={name}
        defaultValue={initial}
        form={form}
      />
    </div>
  );
}
