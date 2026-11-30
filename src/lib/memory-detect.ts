/**
 * Picks facts worth remembering out of what the student types, e.g.
 * "my algebra test is on friday" → "Has an algebra test on Fri, Nov 20."
 * Rules only; a real AI can replace `detectFacts` later.
 */

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export type Fact = { text: string; /** Short follow-up the tutor can say. */ followUp?: string };

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function clean(s: string) {
  return s.replace(/[.!?,;]+$/, "").replace(/\s+/g, " ").trim();
}

function article(word: string) {
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

/** "friday" → { label: "Fri, Nov 20", day: "Friday" } relative to `now`. */
function resolveDay(when: string, now: Date): { label: string; day: string } {
  const w = when.toLowerCase();
  const fmt = (d: Date) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const idx = DAYS.findIndex((d) => w.includes(d));
  if (idx >= 0) {
    const d = new Date(now);
    const ahead = (idx - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + ahead);
    return { label: fmt(d), day: cap(DAYS[idx]) };
  }
  if (/\btomorrow\b/.test(w)) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    return { label: fmt(d), day: "tomorrow" };
  }
  const plain = clean(when.replace(/^(on|at|in)\s+/i, ""));
  return { label: plain, day: plain };
}

/** What to practice first for a subject, used in the tutor's follow-up. */
const FIRST_TOPIC: Record<string, string> = {
  algebra: "Two-step equations first?",
  math: "Two-step equations first?",
  maths: "Two-step equations first?",
  chemistry: "Balancing equations first?",
  physics: "Units and kinematics first?",
  biology: "Cells and organelles first?",
  history: "A timeline of the key events first?",
};

export function detectFacts(message: string, now = new Date()): Fact[] {
  const text = message.trim();
  const facts: Fact[] = [];

  // "my algebra test is on friday", "my chemistry exam is tomorrow"
  const test = text.match(
    /\bmy\s+([a-z][a-z ]{1,30}?)\s+(test|exam|quiz|final|midterm)s?\s+(?:is|are)\s+((?:on\s+|this\s+|next\s+)?[a-z0-9 ,]{3,30})/i,
  );
  if (test) {
    const subject = clean(test[1]).toLowerCase();
    const kind = test[2].toLowerCase();
    const when = resolveDay(test[3], now);
    facts.push({
      text: `Has ${article(subject)} ${subject} ${kind} on ${when.label}.`,
      followUp: `Then let's get you ready for ${when.day}. ${FIRST_TOPIC[subject] ?? "Where should we start?"}`,
    });
  }

  // "I take Algebra 1 and Chemistry", "I'm taking biology"
  const takes = text.match(/\bi(?:'m| am)?\s+(?:take|taking)\s+([A-Za-z0-9 ,&]+?)(?:\s+this\s+\w+)?(?:[.!?]|$)/i);
  if (takes) facts.push({ text: `Takes ${clean(takes[1])}.`, followUp: "Good to know. I'll keep those classes in mind." });

  // "I find word problems hard"
  const finds = text.match(/\bi\s+find\s+([a-z0-9 ]+?)\s+(really\s+|very\s+|so\s+)?(hard|difficult|confusing|tricky|easy)\b/i);
  if (finds) {
    const hard = finds[3].toLowerCase() !== "easy";
    facts.push({
      text: `Finds ${clean(finds[1])} ${hard ? "hard" : "easy"}.`,
      followUp: hard ? "Noted. We'll go slower on those, with more worked examples." : "Great, then we can move faster there.",
    });
  }

  // "I'm in grade 11", "I'm in year 9"
  const grade = text.match(/\bi(?:'m| am)\s+in\s+(grade|year|class)\s+(\d{1,2})\b/i);
  if (grade) facts.push({ text: `Is in ${grade[1].toLowerCase()} ${grade[2]}.` });

  // "my weakest subject is chemistry", "my favorite subject is history"
  const subject = text.match(/\bmy\s+(weakest|strongest|favou?rite|best|worst)\s+subject\s+is\s+([a-z ]{2,30})/i);
  if (subject) facts.push({ text: `${cap(subject[1].toLowerCase())} subject is ${clean(subject[2])}.` });

  // "I learn best with examples"
  const learns = text.match(/\bi\s+learn\s+best\s+(with|by|when)\s+([^.!?]{3,60})/i);
  if (learns) facts.push({ text: `Learns best ${learns[1].toLowerCase()} ${clean(learns[2])}.` });

  return facts;
}
