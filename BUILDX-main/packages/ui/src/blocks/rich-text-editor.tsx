"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Italic, List, ListOrdered, Quote } from "lucide-react";
import * as React from "react";
import { cn } from "../lib/utils";

/** Tiptap editor used for CMS pages, announcements and the email composer. Emits HTML. */
export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write something…",
  className,
  "aria-label": ariaLabel = "Rich text editor",
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "prose prose-sm dark:prose-invert max-w-none min-h-40 px-3 py-2 focus:outline-none",
        "aria-label": ariaLabel,
        "data-placeholder": placeholder,
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
  });

  const btn = (active: boolean) =>
    cn("rounded p-1.5 hover:bg-accent", active && "bg-accent text-accent-foreground");

  return (
    <div
      className={cn(
        "border-input focus-within:ring-ring/50 rounded-md border shadow-xs focus-within:ring-[3px]",
        className,
      )}
    >
      <div role="toolbar" aria-label="Formatting" className="flex gap-0.5 border-b p-1">
        <button
          type="button"
          aria-label="Bold"
          className={btn(!!editor?.isActive("bold"))}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Italic"
          className={btn(!!editor?.isActive("italic"))}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Heading"
          className={btn(!!editor?.isActive("heading", { level: 2 }))}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Bullet list"
          className={btn(!!editor?.isActive("bulletList"))}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Numbered list"
          className={btn(!!editor?.isActive("orderedList"))}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Quote"
          className={btn(!!editor?.isActive("blockquote"))}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="size-4" />
        </button>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
