"use client";

import { useEffect, useState, type KeyboardEvent, type PointerEvent } from "react";

interface Props {
  /** The id of what scrolls, and which of its children the ticks stand for. */
  scroller: string;
  items: string;
  label: string;
  /** How long each tick is, from 0 to 1. */
  lengths: number[];
  names: string[];
  /** How much of a tick is filled, from 0 to 1. */
  fill?: number[];
  colours?: string[];
  className?: string;
}

/** A scrollbar that shows what it scrolls: a tick to each part, as long as the part, under a lens. */
export default function ScrollRuler({ scroller, items, label, lengths, names, fill, colours, className = "" }: Props) {
  const n = lengths.length;
  const [seen, setSeen] = useState<[number, number]>([0, 0]);
  const [at, setAt] = useState<number | null>(null);

  useEffect(() => {
    const root = document.getElementById(scroller);
    if (!root) return;
    let frame = 0;
    const look = () => {
      frame = 0;
      const rows = root.querySelectorAll(items);
      const { top, bottom } = root.getBoundingClientRect();
      /** The first row that has `edge` below a line, by halves, since a surah can have 286. */
      const first = (edge: "top" | "bottom", line: number) => {
        let [a, b] = [0, rows.length];
        while (a < b) {
          const mid = (a + b) >> 1;
          if (rows[mid].getBoundingClientRect()[edge] > line) b = mid;
          else a = mid + 1;
        }
        return a;
      };
      const from = Math.max(0, Math.min(rows.length - 1, first("bottom", top + 8)));
      const to = Math.max(from, first("top", bottom - 8) - 1);
      setSeen((s) => (s[0] === from && s[1] === to ? s : [from, to]));
    };
    const soon = () => {
      frame ||= requestAnimationFrame(look);
    };
    look();
    root.addEventListener("scroll", soon, { passive: true });
    const sized = new ResizeObserver(soon);
    sized.observe(root);
    if (root.firstElementChild) sized.observe(root.firstElementChild);
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("scroll", soon);
      sized.disconnect();
    };
  }, [scroller, items, n]);

  const go = (i: number) => {
    const root = document.getElementById(scroller);
    const row = root?.querySelectorAll(items)[i];
    if (root && row) root.scrollTop += row.getBoundingClientRect().top - root.getBoundingClientRect().top - 12;
  };
  const under = (e: PointerEvent) => {
    const { top, height } = e.currentTarget.getBoundingClientRect();
    return Math.min(n - 1, Math.max(0, Math.floor(((e.clientY - top) / height) * n)));
  };
  const press = (e: KeyboardEvent) => {
    const page = Math.max(1, seen[1] - seen[0]);
    const to = { ArrowDown: seen[0] + 1, ArrowUp: seen[0] - 1, PageDown: seen[0] + page, PageUp: seen[0] - page, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(Math.min(n - 1, Math.max(0, to)));
  };

  const faint = new Map<string, string>();
  const full = new Map<string, string>();
  lengths.forEach((l, i) => {
    const c = colours?.[i] ?? "currentColor";
    const add = (to: Map<string, string>, w: number) => w > 0 && to.set(c, `${to.get(c) ?? ""}M0 ${i + 0.5}h${(w * 100).toFixed(1)}`);
    add(faint, l);
    add(full, l * (fill?.[i] ?? 0));
  });

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={n}
      aria-valuenow={Math.min(n, seen[0] + 1)}
      aria-valuetext={names[seen[0]]}
      className={`scroll-ruler ${className}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        go(under(e));
      }}
      onPointerMove={(e) => {
        const i = under(e);
        setAt(i);
        if (e.buttons & 1) go(i);
      }}
      onPointerLeave={() => setAt(null)}
      onKeyDown={press}
    >
      <svg viewBox={`0 0 100 ${n}`} preserveAspectRatio="none" fill="none" strokeWidth={n > 300 ? 0.8 : n > 160 ? 1.4 : 2.4} aria-hidden>
        {[...faint].map(([c, d]) => <path key={c} d={d} stroke={c} opacity={0.42} />)}
        {[...full].map(([c, d]) => <path key={c} d={d} stroke={c} />)}
      </svg>
      <span className="lens" style={{ top: `${(seen[0] / n) * 100}%`, height: `${((seen[1] - seen[0] + 1) / n) * 100}%` }} />
      {at !== null && at < n && <span className="tick-name" style={{ top: `${((at + 0.5) / n) * 100}%` }}>{names[at]}</span>}
    </div>
  );
}
