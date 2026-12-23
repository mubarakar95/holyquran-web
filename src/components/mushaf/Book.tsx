"use client";

import { useMemo, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { ayahsOfPage, JUZ_PAGES, juzOfPage, PAGES, surahOfPage } from "@/lib/pages";
import { useRecord } from "@/lib/record";
import { SURAHS } from "@/lib/surahs";

interface Props {
  /** The pages that are open, the first and the last. */
  page: number;
  last: number;
  onTurn: (page: number) => void;
  children: ReactNode;
}

/**
 * The open mushaf between its two edges. As in the hand, the pages gone by lie
 * to the right and those to come to the left, each pile as thick as it is long,
 * and those that have been read are gilded. A thumb tab marks every juz.
 */
export default function Book({ page, last, onTurn, children }: Props) {
  const { isReadAt } = useRecord();
  const gilded = useMemo(
    () =>
      Array.from({ length: PAGES }, (_, i) => {
        const [from, until] = ayahsOfPage(i + 1);
        for (let at = from; at < until; at++) if (!isReadAt(at)) return false;
        return true;
      }),
    [isReadAt],
  );
  return (
    <div className="book-frame">
      <div className="book">
        <Edge ahead from={last + 1} to={PAGES} gilded={gilded} juz={juzOfPage(page)} onTurn={onTurn} />
        <div className="book-pages">{children}</div>
        <Edge from={1} to={page - 1} gilded={gilded} juz={juzOfPage(page)} onTurn={onTurn} />
      </div>
    </div>
  );
}

interface EdgeProps {
  ahead?: boolean;
  from: number;
  to: number;
  gilded: boolean[];
  juz: number;
  onTurn: (page: number) => void;
}

/** One pile, seen from the side. From left to right its pages run back towards the first. */
function Edge({ ahead = false, from, to, gilded, juz, onTurn }: EdgeProps) {
  const count = Math.max(0, to - from + 1);
  const [at, setAt] = useState<{ page: number; y: number } | null>(null);

  let gold = "";
  for (let p = to; p >= from; p--) {
    if (!gilded[p - 1]) continue;
    const start = to - p;
    while (p > from && gilded[p - 2]) p--;
    gold += `M${start} 0H${to - p + 1}V1H${start}z`;
  }

  /** How far a page is from the left of the pile, from 0 to 1. */
  const place = (p: number) => (count ? Math.min(1, Math.max(0, (to - p) / count)) : 0);
  const under = (e: PointerEvent) => {
    const { left, top, width } = e.currentTarget.getBoundingClientRect();
    const x = Math.min(0.999, Math.max(0, (e.clientX - left) / width));
    return { page: Math.max(from, to - Math.floor(x * count)), y: e.clientY - top };
  };
  // The juz being read keeps its tab on the right, though it may begin on the page that is open.
  const tabs = JUZ_PAGES.flatMap((p, i) => ((ahead ? p >= from : p < from + count || i + 1 <= juz) ? [{ n: i + 1, p }] : []));

  return (
    <div className={`edge ${ahead ? "ahead" : "behind"}`} style={{ "--part": count / PAGES } as CSSProperties}>
      {count > 0 && (
        <div
          className="edge-pages"
          aria-hidden
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setAt(under(e));
          }}
          onPointerMove={(e) => setAt(under(e))}
          onPointerUp={(e) => {
            onTurn(under(e).page);
            setAt(null);
          }}
          onPointerLeave={() => setAt(null)}
          onPointerCancel={() => setAt(null)}
        >
          <svg viewBox={`0 0 ${count} 1`} preserveAspectRatio="none"><path d={gold} /></svg>
        </div>
      )}
      {tabs.map(({ n, p }) => (
        <button
          key={n}
          type="button"
          className="thumb"
          aria-current={n === juz ? "true" : undefined}
          aria-label={`Juz ${n}, page ${p}`}
          title={`Juz ${n}, page ${p}, ${SURAHS[surahOfPage(p) - 1].name}`}
          style={{ "--n": n - 1, "--in": ahead ? place(p) : 1 - place(p) } as CSSProperties}
          onClick={() => onTurn(p)}
        >
          {n}
        </button>
      ))}
      {at && (
        <span className="edge-name" style={{ top: at.y }}>
          <b>{at.page}</b> {SURAHS[surahOfPage(at.page) - 1].name}
        </span>
      )}
    </div>
  );
}
