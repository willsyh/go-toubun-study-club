import type { Note } from "./local-store";

/** Saves every note as one Markdown file, newest first. */
export function downloadNotes(notes: Note[]) {
  const sorted = [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
  const parts = sorted.map((n) => {
    const meta = [new Date(n.updatedAt).toLocaleDateString(undefined, { dateStyle: "medium" })];
    if (n.source?.question) meta.push(`From: ${n.source.question}`);
    return `## ${n.title || "Untitled"}\n\n_${meta.join(" · ")}_\n\n${n.body.trim()}\n`;
  });
  const md = `# My study notes\n\n${parts.join("\n---\n\n") || "_No notes yet._\n"}`;
  const url = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `study-notes-${new Date().toISOString().slice(0, 10)}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
