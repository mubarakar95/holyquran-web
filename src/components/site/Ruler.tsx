"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";

interface Props {
  label: string;
  /** How tall each bar stands, from 0 to 1. */
  heights: number[];
  /** How much of a bar is filled, from 0 to 1. */
  fill?: (i: number) => number;
  /** The colour of a bar. Bars of one colour are drawn together. */
  colour?: (i: number) => string;
  /** The bar where the reader is, which keeps its name on show. */
  here?: number;
  text: (i: number) => string;
  onPick: (i: number) => void;
  className?: string;
}

/** Bars side by side, one for each part of a whole. Any can be read by pointing at it, and opened. */
export default function Ruler({ label, heights, fill, colour = () => "currentColor", here = -1, text, onPick, className = "" }: Props) {
  const [at, setAt] = useState<number | null>(null);
  const n = heights.length;
  const shown = at ?? here;

  const faint = new Map<string, string>();
  const full = new Map<string, string>();
  const add = (to: Map<string, string>, c: string, i: number, h: number) =>
    h > 0 && to.set(c, `${to.get(c) ?? ""}M${i + 0.22} 100v${-(h * 100).toFixed(1)}h.56V100z`);
  heights.forEach((h, i) => {
    add(faint, colour(i), i, h);
    add(full, colour(i), i, h * (fill?.(i) ?? 0));
  });

  const under = (e: PointerEvent) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    return Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - left) / width) * n)));
  };
  const press = (e: KeyboardEvent) => {
    const now = shown < 0 ? 0 : shown;
    const to = { ArrowRight: now + 1, ArrowUp: now + 1, ArrowLeft: now - 1, ArrowDown: now - 1, Home: 0, End: n - 1 }[e.key];
    if (e.key === "Enter") onPick(now);
    else if (to === undefined) return;
    else setAt(Math.min(n - 1, Math.max(0, to)));
    e.preventDefault();
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={n}
      aria-valuenow={Math.max(0, shown) + 1}
      aria-valuetext={text(Math.max(0, shown))}
      className={`ruler ${className}`}
      onPointerMove={(e) => setAt(under(e))}
      onPointerLeave={() => setAt(null)}
      onBlur={() => setAt(null)}
      onKeyDown={press}
      onClick={(e) => onPick(under(e as unknown as PointerEvent))}
    >
      <svg viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" aria-hidden>
        {[...faint].map(([c, d]) => <path key={c} d={d} fill={c} opacity={fill ? 0.42 : 0.75} />)}
        {[...full].map(([c, d]) => <path key={c} d={d} fill={c} />)}
      </svg>
      {shown >= 0 && (
        <span className="ruler-mark" style={{ "--at": `${((shown + 0.5) / n) * 100}%` } as React.CSSProperties}>
          <span>{text(shown)}</span>
        </span>
      )}
    </div>
  );
}
