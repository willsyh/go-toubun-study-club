import { FileText, X } from "lucide-react";
import type { Attachment } from "@/lib/local-store";

const KINDS: [RegExp, string][] = [
  [/\.pdf$/i, "PDF"],
  [/\.docx?$/i, "Word"],
  [/\.pptx?$/i, "PowerPoint"],
  [/\.(xlsx?|csv)$/i, "Spreadsheet"],
  [/\.(txt|md)$/i, "Text"],
  [/\.(png|jpe?g|gif|webp|heic|bmp)$/i, "Image"],
];

export function fileKind(a: Attachment) {
  if (a.type.startsWith("image/")) return "Image";
  return KINDS.find(([re]) => re.test(a.name))?.[1] ?? (a.name.split(".").pop()?.toUpperCase() || "File");
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A photo thumbnail, or a file card with "PDF · 2.4 MB". */
export function AttachmentChip({ item, onRemove }: { item: Attachment; onRemove?: () => void }) {
  const remove = onRemove && (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove ${item.name}`}
      className="absolute -top-2 -right-2 inline-flex size-6 items-center justify-center rounded-full bg-brand text-brand-fg shadow ring-2 ring-field hover:bg-brand-hover"
    >
      <X className="size-3.5" />
    </button>
  );

  if (item.preview) {
    return (
      <span className="relative block">
        {/* eslint-disable-next-line @next/next/no-img-element -- local data URL thumbnail */}
        <img
          src={item.preview}
          alt={item.name}
          title={item.name}
          className="size-16 rounded-xl border border-line object-cover"
        />
        {remove}
      </span>
    );
  }

  return (
    <span className="relative flex w-60 max-w-full items-center gap-3 rounded-xl border border-line bg-field px-3 py-2.5 shadow-sm">
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-fg">
        <FileText className="size-4.5" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-ink">{item.name}</span>
        <span className="block text-xs text-muted">
          {fileKind(item)} · {formatSize(item.size)}
        </span>
      </span>
      {remove}
    </span>
  );
}
