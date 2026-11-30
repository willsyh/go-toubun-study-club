import { texToText, type Lesson } from "@/lib/lesson";
import { MathTex, MathText } from "./math";

/** Number of blocks `LessonBody` reveals one by one (intro, each step, check). */
export function lessonBlocks(l: Lesson) {
  return l.steps.length + 2;
}

/** A worked solution: the plan, each step with its equation, then the check. */
export function LessonBody({ lesson, shown, compact = false }: { lesson: Lesson; shown?: number; compact?: boolean }) {
  const visible = shown ?? lessonBlocks(lesson);
  const text = compact ? "text-[15px]" : "text-[17px]";
  return (
    <div className={`leading-relaxed text-ink ${text}`}>
      {visible > 0 && (
        <p className="fade-in">
          <MathText text={lesson.intro} />
        </p>
      )}
      {lesson.steps.map(
        (s, i) =>
          visible > i + 1 && (
            <div key={i} className="fade-up mt-4">
              <p>
                <strong className="font-semibold">{s.label}</strong> {s.text}
              </p>
              <MathTex tex={s.math} display />
            </div>
          ),
      )}
      {visible > lesson.steps.length + 1 && (
        <p className="fade-up mt-4">
          <strong className="font-semibold">Check:</strong> <MathTex tex={lesson.check} />. So{" "}
          <strong className="font-semibold">{texToText(lesson.answer)}</strong>.
        </p>
      )}
    </div>
  );
}
