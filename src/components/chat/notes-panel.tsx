"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { newId, update, useCollection } from "@/lib/local-store";
import { downloadNotes } from "@/lib/notes-export";
import { LessonBody } from "./lesson-body";

/** Notes drawer beside a chat: search, new note, download, and saved answers rendered with their math. */
export function NotesPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const notes = useCollection("notes");
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...notes]
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [notes, query]);

  function create() {
    const now = Date.now();
    const id = newId();
    update("notes", (list) => [...list, { id, title: "", body: "", createdAt: now, updatedAt: now }]);
    router.push(`/notes?n=${id}`);
  }

  return (
    <aside
      className="fade-in fixed inset-y-0 right-0 z-30 flex w-full shrink-0 flex-col border-l border-line bg-canvas shadow-xl sm:w-96 lg:static lg:z-auto lg:shadow-none"
      aria-label="Notes"
    >
      <div className="flex items-center justify-between px-5 pt-4 pb-3">
        <h2 className="text-lg font-semibold text-ink">Notes</h2>
        <button type="button" onClick={onClose} aria-label="Close notes" className="rounded-md p-1.5 text-muted hover:bg-hover hover:text-ink">
          <X className="size-5" />
        </button>
      </div>
      <div className="flex gap-2 px-5">
        <button type="button" onClick={create} className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-brand-fg hover:bg-brand-hover">
          New note
        </button>
        <button
          type="button"
          onClick={() => downloadNotes(notes)}
          disabled={notes.length === 0}
          className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-hover disabled:opacity-50"
        >
          Download notes
        </button>
      </div>
      <label className="mx-5 mt-3 flex items-center gap-2 rounded-xl border border-line px-3">
        <Search className="size-4 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search notes"
          className="h-10 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
        />
      </label>
      <ul className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-5">
        {shown.length === 0 && (
          <li className="py-10 text-center text-sm text-muted">
            {notes.length ? "No notes match." : "No notes yet. Use the note button under an answer to save it here."}
          </li>
        )}
        {shown.map((n) => (
          <li key={n.id} className="rounded-xl border border-line p-4">
            <Link href={`/notes?n=${n.id}`} className="block font-semibold text-ink hover:underline">
              {n.title || "Untitled"}
            </Link>
            <p className="mt-0.5 text-xs text-muted">
              {new Date(n.updatedAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
              {n.source && (
                <>
                  {" · From "}
                  <Link href={`/chat?c=${n.source.chatId}`} className="text-ink-soft underline underline-offset-2 hover:text-ink">
                    {n.source.question}
                  </Link>
                </>
              )}
            </p>
            <div className="mt-3">
              {n.lesson ? (
                <LessonBody lesson={n.lesson} compact />
              ) : (
                <p className="line-clamp-6 text-[15px] whitespace-pre-wrap text-ink">{n.body || "Empty note"}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
