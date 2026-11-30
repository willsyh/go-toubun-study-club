"use client";

import { Trash, X } from "lucide-react";
import { useEffect } from "react";
import { update, useCollection } from "@/lib/local-store";
import { setPref, usePref } from "@/lib/prefs";
import type { Tutor } from "@/lib/tutors";

export const MEMORY_PREF = "gt:memory-on";

export function useMemoryOn() {
  return usePref(MEMORY_PREF, "on") === "on";
}

/** "Let Itsuki remember things about you" switch. */
export function MemorySwitch({ label }: { label: string }) {
  const on = useMemoryOn();
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line px-4 py-3">
      <span className="text-[15px] font-medium text-ink">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => setPref(MEMORY_PREF, on ? "off" : "on")}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${on ? "bg-brand" : "bg-line-strong"}`}
      >
        <span className={`inline-block size-5 rounded-full bg-canvas shadow transition ${on ? "translate-x-5.5" : "translate-x-0.5"}`} />
      </button>
    </label>
  );
}

export function MemoryDialog({ tutor, open, onClose }: { tutor: Tutor; open: boolean; onClose: () => void }) {
  const memory = useCollection("memory");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal
        aria-labelledby="memory-title"
        onClick={(e) => e.stopPropagation()}
        className="fade-up w-full max-w-md rounded-2xl border border-line bg-canvas p-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="memory-title" className="text-lg font-semibold text-ink">
              What {tutor.name} remembers
            </h2>
            <p className="mt-1 text-sm text-muted">What you&apos;ve told {tutor.name} about yourself, kept in this browser only.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-muted hover:bg-hover hover:text-ink">
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-4">
          <MemorySwitch label={`Let ${tutor.name} remember things about you`} />
        </div>
        <ul className="mt-3 max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">
          {memory.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-muted">
              Nothing yet. Mention your classes or a test date in chat and {tutor.name} will remember it.
            </li>
          )}
          {memory.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-4 py-3">
              <p className="flex-1 text-[15px] text-ink">{m.text}</p>
              <button
                type="button"
                onClick={() => update("memory", (list) => list.filter((x) => x.id !== m.id))}
                aria-label={`Forget: ${m.text}`}
                title="Forget this"
                className="rounded-md p-1.5 text-muted hover:bg-hover hover:text-danger"
              >
                <Trash className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
