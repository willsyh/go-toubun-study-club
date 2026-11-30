"use client";

import { Check, ClipboardCheck, RotateCcw, X } from "lucide-react";
import { useMemo, useState } from "react";
import { TutorAvatar } from "@/components/app/tutor-avatar";
import { makeQuiz, type Lesson } from "@/lib/lesson";
import type { Tutor } from "@/lib/tutors";
import { MathTex, MathText } from "./math";

const LETTERS = ["A", "B", "C", "D"];

/** Five practice questions on the same kind of problem, checked one at a time. */
export function LessonQuiz({ lesson, tutor, seed }: { lesson: Lesson; tutor: Tutor; seed: number }) {
  const [round, setRound] = useState(0);
  const quiz = useMemo(() => makeQuiz(lesson, seed + round * 7919), [lesson, seed, round]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);

  const total = quiz.questions.length;
  const done = answers.length === total && index >= total;
  const score = answers.filter((a, i) => a === quiz.questions[i]?.correct).length;

  function restart() {
    setRound((r) => r + 1);
    setIndex(0);
    setAnswers([]);
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-line bg-canvas p-5">
        <Header title={quiz.title} sub="Finished" />
        <div className="mt-4 flex items-start gap-3 rounded-xl bg-bubble p-4">
          <TutorAvatar tutor={tutor} size={32} />
          <div>
            <p className="font-semibold text-ink">
              You got {score} of {total}.
            </p>
            <p className="mt-1 text-[15px] text-ink-soft">
              {score === total
                ? "Perfect. You're ready for this on the test."
                : score >= total - 1
                  ? "Very good. Look back at the one you missed."
                  : "Let's do another round. Read each explanation slowly."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={restart}
          className="mt-4 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-hover"
        >
          <RotateCcw className="size-4" /> New questions
        </button>
      </div>
    );
  }

  const q = quiz.questions[index];
  const picked = answers[index];
  const answered = picked !== undefined;
  const right = picked === q.correct;

  return (
    <div className="rounded-2xl border border-line bg-canvas p-5">
      <Header title={quiz.title} sub={`Question ${index + 1} of ${total}`} />
      <p className="mt-4 text-[17px] text-ink">
        <MathText text={q.prompt} />
      </p>
      <ul className="mt-4 space-y-2.5">
        {q.options.map((opt, i) => {
          const isCorrect = i === q.correct;
          const tone = !answered
            ? "border-line hover:border-line-strong hover:bg-hover"
            : isCorrect
              ? "border-success/50 bg-success/10"
              : i === picked
                ? "border-danger/50 bg-danger/10"
                : "border-line opacity-60";
          return (
            <li key={i}>
              <button
                type="button"
                disabled={answered}
                onClick={() => setAnswers((a) => [...a.slice(0, index), i])}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${tone}`}
              >
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-bubble text-xs font-medium text-ink-soft">
                  {LETTERS[i]}
                </span>
                <span className="flex-1 text-ink">
                  <MathTex tex={opt} />
                </span>
                {answered && isCorrect && <Check className="size-4 text-success" />}
                {answered && !isCorrect && i === picked && <X className="size-4 text-danger" />}
              </button>
            </li>
          );
        })}
      </ul>

      {answered && (
        <div className="fade-up mt-4 flex items-start gap-3 rounded-xl bg-bubble p-4">
          <TutorAvatar tutor={tutor} size={32} />
          <div className="min-w-0 flex-1">
            <p className={`font-semibold ${right ? "text-success" : "text-danger"}`}>
              {right ? "That's right." : "Not quite."}
            </p>
            <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">
              <MathText text={q.explain} />
            </p>
          </div>
        </div>
      )}

      {answered && (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setIndex((i) => i + 1)}
            className="rounded-full bg-brand px-5 py-2 text-sm font-medium text-brand-fg hover:bg-brand-hover"
          >
            {index + 1 < total ? "Next question" : "See score"}
          </button>
        </div>
      )}
    </div>
  );
}

function Header({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex size-8 items-center justify-center rounded-lg border border-line text-ink-soft">
        <ClipboardCheck className="size-4" />
      </span>
      <div>
        <p className="text-[15px] font-semibold text-ink">{title}</p>
        <p className="text-xs text-muted">{sub}</p>
      </div>
    </div>
  );
}
