import { Fragment, type ReactNode } from "react";

/**
 * Isolates Latin/mathematical runs inside Arabic text.
 *
 * A prompt like «حل المعادلة: 2x + 3 = 11» is one RTL paragraph, so the browser
 * lays the equation out right-to-left and the student reads it mirrored
 * («11 = 3 + 2x»). Wrapping each run in <bdi dir="ltr"> gives the equation its
 * own directional context without touching the Arabic around it.
 */
const MATH_RUN =
  /[A-Za-z0-9][A-Za-z0-9+\-*/=<>^()[\]{}.,:%°|_'\u2212\u00d7\u00f7\u221a\u03c0\u222b]*(?:[ \t]+[A-Za-z0-9+\-*/=<>^()[\]{}.,:%°|_'\u2212\u00d7\u00f7\u221a\u03c0\u222b]+)*/g;

export function MathText({ children }: { children: string }) {
  if (!children) return null;
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  MATH_RUN.lastIndex = 0;
  while ((match = MATH_RUN.exec(children)) !== null) {
    if (match.index > cursor) nodes.push(children.slice(cursor, match.index));
    nodes.push(
      <bdi key={`m${match.index}`} dir="ltr" className="math-run">
        {match[0]}
      </bdi>,
    );
    cursor = match.index + match[0].length;
  }
  if (cursor < children.length) nodes.push(children.slice(cursor));
  return <Fragment>{nodes}</Fragment>;
}
