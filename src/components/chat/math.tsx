import { Fragment, type ReactNode } from "react";

/**
 * A very small TeX renderer for the demo lessons: numbers, variables,
 * + − = × ·, parentheses, `\frac{a}{b}`, `\hl{...}` and `^{...}`.
 * Enough for school algebra without pulling in a math library.
 */
const MATH_FONT = '"Cambria Math", "STIX Two Math", "Latin Modern Math", Cambria, "Times New Roman", serif';

export function MathTex({ tex, display = false }: { tex: string; display?: boolean }) {
  return (
    <span
      className={`whitespace-nowrap ${display ? "my-3 flex justify-center text-[1.3em]" : "text-[1.08em]"}`}
      style={{ fontFamily: MATH_FONT }}
      role="math"
      aria-label={tex.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1 over $2").replace(/\\hl|[{}\\]/g, "")}
    >
      <span aria-hidden>{render(tex)}</span>
    </span>
  );
}

/** Prose with `$inline math$` and `**bold**`. */
export function MathText({ text }: { text: string }) {
  const parts = text.split(/(\$[^$]+\$|\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("$") && p.endsWith("$") && p.length > 1 ? (
          <MathTex key={i} tex={p.slice(1, -1)} />
        ) : p.startsWith("**") && p.endsWith("**") ? (
          <strong key={i} className="font-semibold">
            {p.slice(2, -2)}
          </strong>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

/** Reads a `{...}` group starting at `i` (which must be "{"). Returns [content, nextIndex]. */
function group(src: string, i: number): [string, number] {
  if (src[i] !== "{") return [src[i] ?? "", i + 1];
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}" && --depth === 0) return [src.slice(i + 1, j), j + 1];
  }
  return [src.slice(i + 1), src.length];
}

function render(src: string, afterOperand = false): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  let key = 0;
  // A minus is unary (no spacing) at the start or right after an operator / opening bracket.
  let prevIsOperand = afterOperand;

  while (i < src.length) {
    const ch = src[i];
    if (ch === " ") {
      i++;
      continue;
    }
    if (src.startsWith("\\frac", i)) {
      const [num, a] = group(src, i + 5);
      const [den, b] = group(src, a);
      out.push(
        <span key={key++} className="mx-[0.1em] inline-flex flex-col items-center align-middle leading-[1.15]">
          <span className="px-[0.15em] text-[0.9em]">{render(num)}</span>
          <span className="h-px w-full bg-current" />
          <span className="px-[0.15em] text-[0.9em]">{render(den)}</span>
        </span>,
      );
      i = b;
      prevIsOperand = true;
      continue;
    }
    if (src.startsWith("\\hl", i)) {
      const [inner, next] = group(src, i + 3);
      out.push(
        <span key={key++} className="font-semibold text-success">
          {render(inner, prevIsOperand)}
        </span>,
      );
      i = next;
      prevIsOperand = !/[+\-=]\s*$/.test(inner);
      continue;
    }
    if (src.startsWith("\\times", i) || src.startsWith("\\cdot", i)) {
      const isTimes = src.startsWith("\\times", i);
      out.push(<Op key={key++}>{isTimes ? "×" : "·"}</Op>);
      i += isTimes ? 6 : 5;
      prevIsOperand = false;
      continue;
    }
    if (ch === "^") {
      const [inner, next] = group(src, i + 1);
      out.push(
        <sup key={key++} className="text-[0.7em]">
          {render(inner)}
        </sup>,
      );
      i = next;
      continue;
    }
    if (/\d|\./.test(ch)) {
      let j = i;
      while (j < src.length && /[\d.]/.test(src[j])) j++;
      out.push(<span key={key++}>{src.slice(i, j)}</span>);
      i = j;
      prevIsOperand = true;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      out.push(
        <i key={key++} className="pr-[0.04em]">
          {ch}
        </i>,
      );
      i++;
      prevIsOperand = true;
      continue;
    }
    if (ch === "-" && !prevIsOperand) {
      out.push(<span key={key++}>−</span>);
      i++;
      continue;
    }
    if ("+-=<>".includes(ch)) {
      out.push(<Op key={key++}>{ch === "-" ? "−" : ch}</Op>);
      i++;
      prevIsOperand = false;
      continue;
    }
    if (ch === "(") {
      out.push(<span key={key++}>(</span>);
      prevIsOperand = false;
    } else {
      out.push(<span key={key++}>{ch}</span>);
      prevIsOperand = ch === ")";
    }
    i++;
  }
  return out;
}

function Op({ children }: { children: ReactNode }) {
  return <span className="mx-[0.28em]">{children}</span>;
}
