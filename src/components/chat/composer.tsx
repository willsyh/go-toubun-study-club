"use client";

import { ArrowUp, Paperclip } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import type { Attachment } from "@/lib/local-store";
import { AttachmentChip } from "./attachments";

const MAX_FILES = 5;
const ACCEPT = "image/*,.pdf,.doc,.docx,.txt,.md,.ppt,.pptx,.xls,.xlsx,.csv";

/** Shrinks a photo to a small JPEG data URL for the chat thumbnail. */
async function thumbnail(file: File): Promise<string | undefined> {
  if (!file.type.startsWith("image/")) return undefined;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 240 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.75);
  } catch {
    return undefined;
  }
}

async function toAttachments(files: File[]): Promise<Attachment[]> {
  return Promise.all(
    files.map(async (f) => ({ name: f.name || "Photo.png", size: f.size, type: f.type, preview: await thumbnail(f) })),
  );
}

export function Composer({
  onSend,
  disabled = false,
  autoFocus = false,
  placeholder = "Ask anything",
}: {
  onSend: (text: string, attachments: Attachment[]) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const canSend = !disabled && (text.trim().length > 0 || files.length > 0);

  function resize() {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }

  async function add(picked: File[]) {
    if (!picked.length) return;
    const items = await toAttachments(picked);
    setFiles((list) => [...list, ...items].slice(0, MAX_FILES));
  }

  function send() {
    if (!canSend) return;
    onSend(text.trim(), files);
    setText("");
    setFiles([]);
    requestAnimationFrame(resize);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  return (
    <div
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void add(Array.from(e.dataTransfer.files));
      }}
      className={`w-full rounded-[28px] border bg-field shadow-[0_2px_10px_rgba(15,35,66,0.06)] transition focus-within:border-muted ${
        dragging ? "border-brand ring-4 ring-brand/10" : "border-line-strong"
      }`}
    >
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2 px-4 pt-3">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`}>
              <AttachmentChip item={f} onRemove={() => setFiles((list) => list.filter((_, j) => j !== i))} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Attach a photo or file"
          title="Attach a photo, PDF or doc"
          disabled={files.length >= MAX_FILES}
          className="mb-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-hover disabled:opacity-40"
        >
          <Paperclip className="size-5" />
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          accept={ACCEPT}
          onChange={(e) => {
            void add(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <textarea
          ref={textRef}
          rows={1}
          value={text}
          autoFocus={autoFocus}
          onChange={(e) => {
            setText(e.target.value);
            resize();
          }}
          onPaste={(e) => {
            const pasted = Array.from(e.clipboardData.files);
            if (pasted.length) {
              e.preventDefault();
              void add(pasted);
            }
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label="Message"
          className="max-h-[220px] min-h-11 flex-1 resize-none bg-transparent py-2.5 text-lg leading-6 text-ink outline-none placeholder:text-muted"
        />
        <button
          type="button"
          onClick={send}
          disabled={!canSend}
          aria-label="Send message"
          className="mb-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-brand-fg transition hover:bg-brand-hover disabled:bg-line-strong disabled:text-canvas"
        >
          <ArrowUp className="size-5" />
        </button>
      </div>
    </div>
  );
}
