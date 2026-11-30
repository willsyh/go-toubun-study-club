/**
 * Worked solutions, video scenes and quizzes for linear equations in one
 * unknown ("2x + 5 = 17"). This is the demo "brain" behind the step-by-step
 * answers in /chat until a real AI is connected.
 *
 * Math is written in a tiny TeX subset that `<MathText>` understands:
 * `\frac{a}{b}`, `\hl{...}` (highlight), `\times`, `\cdot`, `^{...}`.
 * In prose, math goes between `$...$`.
 */

export type LessonStep = { label: string; text: string; math: string };

export type Lesson = {
  topic: string;
  /** The equation as TeX, e.g. "2x + 5 = 17". */
  problem: string;
  /** One-line plan, prose with `$math$` and `**bold**`. */
  intro: string;
  steps: LessonStep[];
  /** TeX of the substituted check, e.g. "2(6) + 5 = 17". */
  check: string;
  /** TeX of the answer, e.g. "x = 6". */
  answer: string;
  /** Kept so videos and quizzes can be rebuilt without reparsing. */
  eq: Equation;
};

/** a·v + b = c */
export type Equation = { a: number; b: number; c: number; v: string };

// ------------------------------------------------------------------ parsing

/**
 * Finds the first linear equation in free text. Accepts forms like
 * "2x + 5 = 17", "3x-4=11", "x + 7 = 2", "5y = 20", "17 = 2x + 5".
 */
export function findEquation(text: string): Equation | null {
  const cleaned = text.replace(/[−–]/g, "-").replace(/×/g, "*");
  // The variable is a single letter, not part of a word ("solve", "is").
  const term = String.raw`(-?\s*\d*)\s*\*?\s*([a-z])(?![a-z])`;
  const num = String.raw`\s*([+-]\s*\d+)?\s*`;
  const left = new RegExp(String.raw`(?:^|[^\w./])${term}${num}=\s*(-?\s*\d+)(?![\w.])`, "i");
  const m = cleaned.match(left);
  if (m) return build(m[1], m[2], m[3], m[4]);
  const right = new RegExp(String.raw`(?:^|[^\w./])(-?\s*\d+)\s*=\s*${term}${num}(?![\w.]|\s*[*/^=])`, "i");
  const r = cleaned.match(right);
  if (r) return build(r[2], r[3], r[4], r[1]);
  return null;
}

function build(coefRaw: string, v: string, bRaw: string | undefined, cRaw: string): Equation | null {
  const coef = coefRaw.replace(/\s+/g, "");
  const b = bRaw?.replace(/\s+/g, "");
  const c = cRaw.replace(/\s+/g, "");
  const a = coef === "" ? 1 : coef === "-" ? -1 : Number(coef);
  if (!Number.isFinite(a) || a === 0) return null;
  return { a, b: b ? Number(b) : 0, c: Number(c), v: v.toLowerCase() };
}

// ------------------------------------------------------------------ helpers

function gcd(x: number, y: number): number {
  x = Math.abs(x);
  y = Math.abs(y);
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

/** TeX for p/q, reduced; an integer when it divides evenly. */
function frac(p: number, q: number): string {
  if (q < 0) [p, q] = [-p, -q];
  const g = gcd(p, q);
  p /= g;
  q /= g;
  if (q === 1) return String(p);
  return p < 0 ? `-\\frac{${-p}}{${q}}` : `\\frac{${p}}{${q}}`;
}

function solutionOf(eq: Equation): string {
  return frac(eq.c - eq.b, eq.a);
}

/** "2x", "x", "-x", "-3x" */
function termTex(a: number, v: string) {
  return a === 1 ? v : a === -1 ? `-${v}` : `${a}${v}`;
}

export function equationTex(eq: Equation) {
  const { a, b, c, v } = eq;
  const lhs = b === 0 ? termTex(a, v) : `${termTex(a, v)} ${b > 0 ? "+" : "-"} ${Math.abs(b)}`;
  return `${lhs} = ${c}`;
}

function paren(n: string) {
  return n.startsWith("-") ? `(${n})` : n;
}

/** Spoken numbers for captions, e.g. 17 → "seventeen". Falls back to digits. */
export function sayNumber(n: number): string {
  const ones = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
    "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  if (!Number.isInteger(n)) return String(n);
  if (n < 0) return `minus ${sayNumber(-n)}`;
  if (n < 20) return ones[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? `-${ones[n % 10]}` : "");
  if (n < 1000) return `${ones[Math.floor(n / 100)]} hundred${n % 100 ? ` ${sayNumber(n % 100)}` : ""}`;
  return String(n);
}

/** Spoken solution: "six", "seven over two". */
function saySolution(eq: Equation) {
  const p = eq.c - eq.b;
  if (p % eq.a === 0) return sayNumber(p / eq.a);
  const g = gcd(p, eq.a);
  let num = p / g;
  let den = eq.a / g;
  if (den < 0) [num, den] = [-num, -den];
  return `${sayNumber(num)} over ${sayNumber(den)}`;
}

// ------------------------------------------------------------------ lesson

const PLANS = [
  "Get **{v}** on its own: {undo}.",
  "We want **{v}** by itself, so {undo}.",
  "To find **{v}**, {undo}.",
];

export function solve(eq: Equation, variant = 0): Lesson {
  const { a, b, c, v } = eq;
  const steps: LessonStep[] = [];
  const undo: string[] = [];
  let rhs = String(c);

  if (b !== 0) {
    const after = c - b;
    undo.push(`undo the ${b > 0 ? "+" : "−"}${Math.abs(b)} first`);
    steps.push({
      label: `Step ${steps.length + 1}.`,
      text: b > 0 ? `Take ${b} from both sides.` : `Add ${-b} to both sides.`,
      math: `${termTex(a, v)} = ${c} ${b > 0 ? "-" : "+"} ${Math.abs(b)} = ${after}`,
    });
    rhs = String(after);
  }
  if (a !== 1) {
    undo.push(a === -1 ? "then flip the sign" : `then the ${a < 0 ? "×(−" + -a + ")" : "×" + a}`);
    steps.push({
      label: `Step ${steps.length + 1}.`,
      text: a === -1 ? "Multiply both sides by −1." : `Divide both sides by ${a}.`,
      math: a === -1 ? `${v} = ${solutionOf(eq)}` : `${v} = \\frac{${rhs}}{${a}} = ${solutionOf(eq)}`,
    });
  }
  if (steps.length === 0) {
    steps.push({ label: "Step 1.", text: "It's already solved.", math: `${v} = ${c}` });
  }
  if (undo.length === 1) undo[0] = undo[0].replace(/ first$/, "").replace(/^then /, "");

  const x = solutionOf(eq);
  const sub = a === 1 ? paren(x) : a === -1 ? `-${paren(x)}` : `${a}(${x})`;
  const check = b === 0 ? `${sub} = ${c}` : `${sub} ${b > 0 ? "+" : "-"} ${Math.abs(b)} = ${c}`;
  const plan = PLANS[Math.abs(variant) % PLANS.length].replace("{v}", v).replace("{undo}", undo.join(", ") || "read it off");

  return {
    topic: b !== 0 && a !== 1 ? "Two-step equations" : "One-step equations",
    problem: equationTex(eq),
    intro: plan,
    steps,
    check,
    answer: `${v} = ${x}`,
    eq,
  };
}

/** Plain-text version for copying, search and notes. */
export function lessonText(l: Lesson) {
  const lines = [stripMarks(l.intro), ""];
  for (const s of l.steps) lines.push(`${s.label} ${s.text}`, `    ${texToText(s.math)}`, "");
  lines.push(`Check: ${texToText(l.check)}. So ${texToText(l.answer)}.`);
  return lines.join("\n");
}

export function stripMarks(prose: string) {
  return prose.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\$(.+?)\$/g, (_, m) => texToText(m));
}

export function texToText(tex: string): string {
  let out = tex;
  for (let i = 0; i < 4; i++) {
    out = out
      .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_, p, q) => `${wrap(p)}/${wrap(q)}`)
      .replace(/\\hl\{([^{}]*)\}/g, "$1");
  }
  return out.replace(/\\times/g, "×").replace(/\\cdot/g, "·").replace(/\^\{([^{}]*)\}/g, "^$1");
}

function wrap(s: string) {
  return /^[\w.]+$/.test(s) ? s : `(${s})`;
}

// ------------------------------------------------------------------ video

export type Scene = { math: string; caption: string; seconds: number };

/** Short animated walkthrough: one line of math per scene with a spoken caption. */
export function videoScenes(l: Lesson): Scene[] {
  const { a, b, c, v } = l.eq;
  const x = solutionOf(l.eq);
  const scenes: Scene[] = [
    { math: l.problem, caption: `Let's solve ${sayEquation(l.eq)}.`, seconds: 4 },
  ];
  let rhs = c;
  if (b !== 0) {
    rhs = c - b;
    const op = b > 0 ? "-" : "+";
    scenes.push({
      math: `${termTex(a, v)} ${b > 0 ? "+" : "-"} ${Math.abs(b)} \\hl{${op} ${Math.abs(b)}} = ${c} \\hl{${op} ${Math.abs(b)}}`,
      caption: b > 0 ? `Take ${sayNumber(b)} from both sides.` : `Add ${sayNumber(-b)} to both sides.`,
      seconds: 4,
    });
    scenes.push({ math: `${termTex(a, v)} = ${rhs}`, caption: `That leaves ${sayTerm(a, v)} equals ${sayNumber(rhs)}.`, seconds: 4 });
  }
  if (a !== 1) {
    scenes.push({
      math: `\\frac{${termTex(a, v)}}{\\hl{${a}}} = \\frac{${rhs}}{\\hl{${a}}}`,
      caption: `Divide both sides by ${sayNumber(a)}.`,
      seconds: 4,
    });
  }
  scenes.push({ math: `${v} = \\hl{${x}}`, caption: `So ${v} is ${saySolution(l.eq)}.`, seconds: 4 });
  const sub = a === 1 ? `\\hl{${x}}` : `${a === -1 ? "-" : a}(\\hl{${x}})`;
  scenes.push({
    math: b === 0 ? `${sub} = ${c}` : `${sub} ${b > 0 ? "+" : "-"} ${Math.abs(b)} = ${c}`,
    caption: `Check it: ${sayCheck(l.eq)}, really is ${sayNumber(c)}.`,
    seconds: 5,
  });
  return scenes;
}

function sayTerm(a: number, v: string) {
  return a === 1 ? v : a === -1 ? `minus ${v}` : `${sayNumber(a)} ${v}`;
}

function sayEquation(eq: Equation) {
  const { a, b, c, v } = eq;
  const lhs = b === 0 ? sayTerm(a, v) : `${sayTerm(a, v)} ${b > 0 ? "plus" : "minus"} ${sayNumber(Math.abs(b))}`;
  return `${lhs} equals ${sayNumber(c)}`;
}

function sayCheck(eq: Equation) {
  const { a, b } = eq;
  const x = saySolution(eq);
  const head = a === 1 ? x : `${sayNumber(a)} times ${x}`;
  return b === 0 ? head : `${head}, ${b > 0 ? "plus" : "minus"} ${sayNumber(Math.abs(b))}`;
}

// ------------------------------------------------------------------ quiz

export type QuizQuestion = {
  prompt: string;
  options: string[];
  correct: number;
  explain: string;
};

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Five two-step equations with whole-number answers, in the style of `l`. */
export function makeQuiz(l: Lesson, seed: number): { title: string; questions: QuizQuestion[] } {
  const rand = rng(seed);
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const v = l.eq.v;
  const questions: QuizQuestion[] = [];
  const seen = new Set<string>([equationTex(l.eq)]);

  while (questions.length < 5) {
    const a = int(2, 9);
    const x = int(1, 12);
    const b = int(1, 15) * (rand() < 0.3 ? -1 : 1);
    const eq: Equation = { a, b, c: a * x + b, v };
    const tex = equationTex(eq);
    if (seen.has(tex)) continue;
    seen.add(tex);

    const c = eq.c;
    const wrong = [c - b, (c - b) * a, c + b, (c + b) % a === 0 ? (c + b) / a : x + 1, x - 1, x + 2]
      .filter((n, i, arr) => n !== x && arr.indexOf(n) === i);
    const opts = [x, ...wrong.slice(0, 3)];
    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [opts[i], opts[j]] = [opts[j], opts[i]];
    }
    const move = b > 0 ? `Take ${b} from both sides` : `Add ${-b} to both sides`;
    questions.push({
      prompt: `Solve $${tex}$.`,
      options: opts.map((n) => `${v} = ${n}`),
      correct: opts.indexOf(x),
      explain: `${move} to get $${termTex(a, v)} = ${c - b}$ and then divide both sides by ${a}.`,
    });
  }
  return { title: l.topic, questions };
}
