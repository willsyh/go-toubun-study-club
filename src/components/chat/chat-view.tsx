"use client";

import { Bookmark, Check, ClipboardCheck, ClipboardList, Copy, NotebookPen, RefreshCw, Video } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PortraitView, TutorAvatar } from "@/components/app/tutor-avatar";
import { useUser } from "@/components/app/user-context";
import {
  getCollection,
  newId,
  update,
  useCollection,
  type Attachment,
  type Chat,
  type Message,
} from "@/lib/local-store";
import { findEquation, lessonText, solve } from "@/lib/lesson";
import { detectFacts } from "@/lib/memory-detect";
import { createReply } from "@/lib/mock-tutor";
import { setPref, usePref } from "@/lib/prefs";
import { DEFAULT_TUTOR, getTutor, type Tutor, type TutorId } from "@/lib/tutors";
import { CharacterSelect } from "./character-select";
import { AttachmentChip } from "./attachments";
import { Composer } from "./composer";
import { LessonBody, lessonBlocks } from "./lesson-body";
import { LessonQuiz } from "./lesson-quiz";
import { LessonVideo } from "./lesson-video";
import { MemoryDialog, useMemoryOn } from "./memory-dialog";
import { NotesPanel } from "./notes-panel";

const DISCLAIMER = "Answers can be wrong. Check anything important.";

export function ChatView() {
  const chatId = useSearchParams().get("c");
  const chats = useCollection("chats");
  const { user } = useUser();
  const chat = chatId ? chats.find((c) => c.id === chatId) : undefined;

  if (!user) return null; // waiting for the account (and its local data) to load
  if (chatId && !chat) return <MissingChat />;
  return chat ? <Conversation key={chat.id} chat={chat} /> : <NewChat />;
}

// ---------------------------------------------------------------- new chat

function NewChat() {
  const router = useRouter();
  const tutorId = usePref<TutorId>("gt:tutor", DEFAULT_TUTOR);
  const tutor = getTutor(tutorId);
  const memoryOn = useMemoryOn();
  // Every new session starts on the character select; the last pick is preselected.
  const [picking, setPicking] = useState(true);

  if (picking) {
    return (
      <CharacterSelect
        initial={tutor.id}
        onStart={(id) => {
          setPref("gt:tutor", id);
          setPicking(false);
        }}
      />
    );
  }

  function start(text: string, attachments: Attachment[]) {
    const remembered = memoryOn ? remember(text) : [];
    const now = Date.now();
    const chat: Chat = {
      id: newId(),
      title: makeTitle(text, attachments),
      tutorId: tutor.id,
      messages: [userMessage(text, attachments)],
      createdAt: now,
      updatedAt: now,
    };
    update("chats", (list) => [...list, chat]);
    router.push(`/chat?c=${chat.id}`);
    scheduleReply(chat.id, { remembered });
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-between overflow-y-auto px-4">
      <div className="flex w-full max-w-244 flex-1 flex-col items-center justify-center pb-10">
        <TutorAvatar tutor={tutor} size={150} />
        <h1 className="mt-6 text-center text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          What do you want to learn?
        </h1>
        <p className="mt-2 text-center text-[15px] text-muted">
          Studying with <span className="font-medium text-ink">{tutor.name}</span> · {tutor.subjects} ·{" "}
          <button type="button" onClick={() => setPicking(true)} className="font-medium text-ink underline-offset-2 hover:underline">
            Change tutor
          </button>
        </p>
        <div className="mt-8 w-full">
          <Composer onSend={start} autoFocus placeholder={`Ask ${tutor.name} anything`} />
        </div>
      </div>
      <p className="py-3 text-center text-sm text-muted">{DISCLAIMER}</p>
    </div>
  );
}

// ------------------------------------------------------------ conversation

function Conversation({ chat }: { chat: Chat }) {
  const tutor = getTutor(chat.tutorId);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typing = useTyping(chat.id);
  const speaking = useSpeaking(chat.id);
  const memoryOn = useMemoryOn();
  const [panel, setPanel] = useState<"notes" | null>(null);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const lastTutorId = [...chat.messages].reverse().find((m) => m.role === "tutor")?.id;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [chat.messages.length, typing]);

  function send(text: string, attachments: Attachment[]) {
    const remembered = memoryOn ? remember(text) : [];
    update("chats", (list) =>
      list.map((c) =>
        c.id === chat.id
          ? { ...c, messages: [...c.messages, userMessage(text, attachments)], updatedAt: Date.now() }
          : c,
      ),
    );
    scheduleReply(chat.id, { remembered });
  }

  function regenerate(message: Message) {
    update("chats", (list) =>
      list.map((c) => (c.id === chat.id ? { ...c, messages: c.messages.filter((m) => m.id !== message.id) } : c)),
    );
    scheduleReply(chat.id, { remembered: message.remembered, fresh: true });
  }

  return (
    <div className="flex min-h-0 flex-1">
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-4">
        <div className="mx-auto w-full max-w-3xl pt-2 pb-8">
          <div className="mb-6 flex items-center gap-3 border-b border-line pb-4">
            <TutorAvatar tutor={tutor} size={40} talking={speaking} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{tutor.name}</p>
              <p className="truncate text-sm text-muted">
                {speaking ? `${tutor.name} is explaining…` : typing ? `${tutor.name} is thinking…` : tutor.role}
              </p>
            </div>
            <HeaderButton label={`What ${tutor.name} remembers`} onClick={() => setMemoryOpen(true)}>
              <Bookmark className="size-4" />
            </HeaderButton>
            <HeaderButton
              label={panel === "notes" ? "Hide notes" : "Notes"}
              active={panel === "notes"}
              onClick={() => setPanel((p) => (p === "notes" ? null : "notes"))}
            >
              <NotebookPen className="size-4" />
            </HeaderButton>
          </div>
          <ul className="space-y-6">
            {chat.messages.map((m) => (
              <li key={m.id}>
                {m.role === "user" ? (
                  <UserBubble message={m} />
                ) : (
                  <TutorMessage
                    message={m}
                    chat={chat}
                    animate={freshReplies.has(m.id)}
                    onRegenerate={m.id === lastTutorId && !typing ? () => regenerate(m) : undefined}
                    onShowMemory={() => setMemoryOpen(true)}
                  />
                )}
              </li>
            ))}
            {typing && (
              <li className="flex items-center gap-3">
                <TutorAvatar tutor={tutor} size={32} />
                <span className="flex gap-1" aria-label={`${tutor.name} is typing`}>
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="typing-dot size-2 rounded-full bg-muted" />
                  ))}
                </span>
              </li>
            )}
          </ul>
          <div ref={bottomRef} />
        </div>
      </div>
      <div className="px-4">
        <div className="mx-auto w-full max-w-3xl">
          <Composer onSend={send} disabled={typing} placeholder={`Ask ${tutor.name} anything`} />
          <p className="py-3 text-center text-sm text-muted">{DISCLAIMER}</p>
        </div>
      </div>
    </div>
    {panel === "notes" ? (
      <NotesPanel onClose={() => setPanel(null)} />
    ) : (
      tutor.portrait && <TeachingStage tutor={tutor} talking={speaking} thinking={typing} />
    )}
    <MemoryDialog tutor={tutor} open={memoryOpen} onClose={() => setMemoryOpen(false)} />
    </div>
  );
}

function HeaderButton({
  label,
  active = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={`inline-flex size-9 items-center justify-center rounded-full border border-line text-ink-soft transition hover:bg-hover hover:text-ink ${
        active ? "bg-hover text-ink" : ""
      }`}
    >
      {children}
    </button>
  );
}

/** The tutor's full portrait beside the chat on wide screens; her mouth moves while she talks. */
function TeachingStage({ tutor, talking, thinking }: { tutor: Tutor; talking: boolean; thinking: boolean }) {
  const portrait = tutor.portrait!;
  const crop = portrait.stage ?? { x: 0, y: 0, w: portrait.width, h: portrait.height };
  return (
    <aside className="hidden w-85 shrink-0 flex-col justify-end gap-3 pr-6 pb-20 xl:flex" aria-hidden>
      <div className="relative w-full self-end">
        <p
          className={`absolute -top-3 left-4 z-10 max-w-[85%] -translate-y-full rounded-2xl rounded-bl-sm border border-line bg-canvas px-4 py-2 text-[15px] text-ink shadow-sm transition-opacity ${
            talking || thinking ? "opacity-100" : "opacity-0"
          }`}
        >
          {talking ? "Listen carefully, okay?" : "Hmm, let me think…"}
        </p>
        <div
          className="relative w-full overflow-hidden rounded-3xl border border-line shadow-sm"
          style={{
            aspectRatio: `${crop.w} / ${crop.h}`,
            borderColor: talking ? tutor.color : undefined,
            background: `linear-gradient(180deg, ${tutor.color}14, ${tutor.color}33)`,
          }}
        >
          <span className={`absolute inset-0 block ${talking ? "talk-bob" : ""}`}>
            <PortraitView portrait={portrait} crop={crop} talking={talking} sizePx={340} />
          </span>
        </div>
      </div>
    </aside>
  );
}

function UserBubble({ message }: { message: Message }) {
  return (
    <div className="flex flex-col items-end gap-2">
      {message.attachments?.length ? (
        <ul className="flex max-w-[85%] flex-wrap justify-end gap-2">
          {message.attachments.map((a, i) => (
            <li key={`${a.name}-${i}`}>
              <AttachmentChip item={a} />
            </li>
          ))}
        </ul>
      ) : null}
      {message.text && (
        <p className="max-w-[85%] rounded-3xl bg-bubble px-5 py-3 text-[17px] leading-relaxed whitespace-pre-wrap text-ink">
          {message.text}
        </p>
      )}
    </div>
  );
}

function TutorMessage({
  message,
  chat,
  animate,
  onRegenerate,
  onShowMemory,
}: {
  message: Message;
  chat: Chat;
  animate: boolean;
  onRegenerate?: () => void;
  onShowMemory: () => void;
}) {
  const tutor = getTutor(chat.tutorId);
  const { lesson } = message;
  // Plain replies type out; worked solutions reveal one step at a time.
  const shown = useTypewriter(lesson ? "" : message.text, animate && !lesson);
  const blocks = useReveal(lesson ? lessonBlocks(lesson) : 0, animate && !!lesson);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [extra, setExtra] = useState<"video" | "quiz" | null>(null);
  const done = lesson ? blocks >= lessonBlocks(lesson) : shown.length >= message.text.length;
  const talking = animate && !done;
  const endRef = useRef<HTMLSpanElement>(null);
  const extraRef = useRef<HTMLDivElement>(null);

  // While the reply is being "spoken", animate the tutor's mouth and keep the text in view.
  useEffect(() => {
    if (!talking) return;
    setSpeaking(chat.id, true);
    return () => setSpeaking(chat.id, false);
  }, [talking, chat.id]);

  useEffect(() => {
    if (talking) endRef.current?.scrollIntoView({ block: "nearest" });
    if (animate && done) freshReplies.delete(message.id);
  }, [shown, blocks, talking, animate, done, message.id]);

  useEffect(() => {
    if (extra) extraRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [extra]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  function saveToNotes() {
    const now = Date.now();
    const at = chat.messages.findIndex((m) => m.id === message.id);
    const question = chat.messages
      .slice(0, at)
      .reverse()
      .find((m) => m.role === "user");
    const asked = question?.text || question?.attachments?.[0]?.name || chat.title;
    update("notes", (notes) => [
      ...notes,
      {
        id: newId(),
        title: lesson ? lesson.topic : chat.title,
        body: lesson ? message.text : `${tutor.name}:\n${message.text}`,
        lesson,
        source: { chatId: chat.id, question: asked.length > 60 ? `${asked.slice(0, 57)}…` : asked },
        createdAt: now,
        updatedAt: now,
      },
    ]);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div className="flex gap-3">
      <TutorAvatar tutor={tutor} size={32} talking={talking} />
      <div className="min-w-0 flex-1 pt-1">
        {lesson ? (
          <LessonBody lesson={lesson} shown={blocks} />
        ) : (
          <p className="text-[17px] leading-relaxed whitespace-pre-wrap text-ink">{shown}</p>
        )}
        <span ref={endRef} />
        {done && message.remembered?.length ? (
          <div>
            <button
              type="button"
              onClick={onShowMemory}
              title={message.remembered.join("\n")}
              className="fade-in mt-2 inline-flex items-center gap-1.5 rounded-md bg-bubble px-2.5 py-1 text-xs text-ink-soft hover:text-ink"
            >
              <Bookmark className="size-3.5" /> {tutor.name} will remember this
            </button>
          </div>
        ) : null}
        {done && (
          <div className="fade-in mt-3 flex flex-wrap items-center gap-1.5 text-muted">
            {lesson && (
              <>
                <PillButton active={extra === "video"} onClick={() => setExtra((x) => (x === "video" ? null : "video"))}>
                  <Video className="size-4" /> Create video
                </PillButton>
                <PillButton active={extra === "quiz"} onClick={() => setExtra((x) => (x === "quiz" ? null : "quiz"))}>
                  <ClipboardCheck className="size-4" /> Create quiz
                </PillButton>
              </>
            )}
            <ActionButton label={copied ? "Copied" : "Copy"} onClick={copy}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </ActionButton>
            <ActionButton label={saved ? "Saved to notes" : "Save to notes"} onClick={saveToNotes}>
              {saved ? <Check className="size-4" /> : <ClipboardList className="size-4" />}
            </ActionButton>
            {onRegenerate && (
              <ActionButton label="Regenerate" onClick={onRegenerate}>
                <RefreshCw className="size-4" />
              </ActionButton>
            )}
            {message.demo && !lesson && (
              <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-xs">
                Demo reply · AI not connected yet
              </span>
            )}
          </div>
        )}
        {lesson && extra && (
          <div ref={extraRef} className="fade-up mt-4">
            {extra === "video" ? (
              <LessonVideo lesson={lesson} tutor={tutor} />
            ) : (
              <LessonQuiz lesson={lesson} tutor={tutor} seed={hashId(message.id)} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function PillButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium text-ink transition hover:bg-hover ${
        active ? "border-line-strong bg-hover" : "border-line"
      }`}
    >
      {children}
    </button>
  );
}

function ActionButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="inline-flex size-8 items-center justify-center rounded-md transition hover:bg-hover hover:text-ink"
    >
      {children}
    </button>
  );
}

function MissingChat() {
  const router = useRouter();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-lg text-ink">This chat isn&apos;t in this browser.</p>
      <p className="max-w-md text-muted">Chats are saved only on the device where you had them.</p>
      <button type="button" onClick={() => router.replace("/chat")} className="btn-primary h-11! w-auto! px-6 text-base!">
        Start a new chat
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ helpers

function userMessage(text: string, attachments: Attachment[]): Message {
  return { id: newId(), role: "user", text, attachments: attachments.length ? attachments : undefined, createdAt: Date.now() };
}

function makeTitle(text: string, attachments: Attachment[]) {
  const base = text.replace(/\s+/g, " ").trim() || attachments[0]?.name || "New chat";
  return base.length > 48 ? `${base.slice(0, 45).trimEnd()}…` : base;
}

/** Chats currently waiting for a reply; module-level so the typing dots survive navigation. */
const typingChats = new Set<string>();
const typingListeners = new Set<() => void>();
/** Replies written during this page visit; only these get the typewriter effect. */
const freshReplies = new Set<string>();

function setTyping(chatId: string, on: boolean) {
  if (on) typingChats.add(chatId);
  else typingChats.delete(chatId);
  typingListeners.forEach((l) => l());
}

function subscribeTyping(listener: () => void) {
  typingListeners.add(listener);
  return () => void typingListeners.delete(listener);
}

function useTyping(chatId: string) {
  return useSyncExternalStore(
    subscribeTyping,
    () => typingChats.has(chatId),
    () => false,
  );
}

/** Chats whose tutor is currently "speaking" (reply being revealed). Shares the typing listeners. */
const speakingChats = new Set<string>();

function setSpeaking(chatId: string, on: boolean) {
  if (on) speakingChats.add(chatId);
  else speakingChats.delete(chatId);
  typingListeners.forEach((l) => l());
}

function useSpeaking(chatId: string) {
  return useSyncExternalStore(
    subscribeTyping,
    () => speakingChats.has(chatId),
    () => false,
  );
}

/** Saves new facts from the student's message to memory; returns their texts. */
function remember(text: string): string[] {
  const facts = detectFacts(text);
  if (!facts.length) return [];
  const known = new Set(getCollection("memory").map((m) => m.text.toLowerCase()));
  const fresh = facts.filter((f) => !known.has(f.text.toLowerCase()));
  if (fresh.length) {
    update("memory", (list) => [
      ...list,
      ...fresh.map((f) => ({ id: newId(), text: f.text, createdAt: Date.now() })),
    ]);
  }
  return facts.map((f) => f.text);
}

function hashId(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return h;
}

/** `fresh` asks for a differently worded reply (Regenerate). */
type ReplyOptions = { remembered?: string[]; fresh?: boolean };

/** Picks what the demo tutor says. This is the one place to swap for a real AI call later. */
function composeReply(chat: Chat, opts: ReplyOptions): Omit<Message, "id" | "createdAt"> {
  const tutor = getTutor(chat.tutorId);
  const question = [...chat.messages].reverse().find((m) => m.role === "user");
  const asked = question?.text ?? "";
  const remembered = opts.remembered?.length ? opts.remembered : undefined;

  const eq = findEquation(asked);
  if (eq) {
    const lesson = solve(eq, opts.fresh ? Math.floor(Math.random() * 1000) : hashId(asked));
    return { role: "tutor", text: lessonText(lesson), lesson, remembered, demo: true };
  }

  const hasPhoto = question?.attachments?.some((a) => a.type.startsWith("image/"));
  if (hasPhoto) {
    return {
      role: "tutor",
      text: "I can see your photo, but I can't read pictures yet in demo mode. Type the problem for me, for example “2x + 5 = 17”, and I'll solve it step by step.",
      remembered,
      demo: true,
    };
  }

  // A short statement that only told us something about the student: just acknowledge it.
  const followUp = detectFacts(asked).find((f) => f.followUp)?.followUp;
  if (followUp && !asked.includes("?") && asked.length < 120) {
    return { role: "tutor", text: followUp, remembered, demo: true };
  }

  const text = createReply({
    tutor,
    question: asked,
    attachmentNames: question?.attachments?.map((a) => a.name) ?? [],
    memory: getCollection("memory").map((m) => m.text),
  });
  return { role: "tutor", text, remembered, demo: true };
}

/** Writes the tutor's reply after a short "thinking" pause. */
function scheduleReply(chatId: string, opts: ReplyOptions = {}) {
  setTyping(chatId, true);
  setTimeout(() => {
    const chat = getCollection("chats").find((c) => c.id === chatId);
    if (!chat) return setTyping(chatId, false);
    const reply: Message = { ...composeReply(chat, opts), id: newId(), createdAt: Date.now() };
    freshReplies.add(reply.id);
    update("chats", (list) =>
      list.map((c) => (c.id === chatId ? { ...c, messages: [...c.messages, reply], updatedAt: Date.now() } : c)),
    );
    setTyping(chatId, false);
  }, 900 + Math.random() * 600);
}

/** Shows `total` blocks one after another for fresh replies (all at once otherwise). */
function useReveal(total: number, animate: boolean) {
  const [count, setCount] = useState(animate ? 0 : total);
  useEffect(() => {
    if (count >= total) return;
    const id = setTimeout(() => setCount((c) => c + 1), count === 0 ? 150 : 750);
    return () => clearTimeout(id);
  }, [count, total]);
  return count;
}

/** Reveals text a few characters at a time for freshly written replies. */
function useTypewriter(text: string, animate: boolean) {
  const [count, setCount] = useState(animate ? 0 : text.length);
  useEffect(() => {
    if (count >= text.length) return;
    // ~2 characters every 28ms: slow enough to read along while the tutor "talks".
    const id = setTimeout(() => setCount((c) => Math.min(text.length, c + 2)), 28);
    return () => clearTimeout(id);
  }, [count, text.length]);
  return text.slice(0, count);
}
