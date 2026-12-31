"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { SURAHS } from "@/lib/surahs";
import WORDS from "./court-words.json";
import { sound } from "./sound";

/** How many words stand on one line, by how wide the window is. */
const ROOM = [[640, 3], [1024, 5], [1500, 5], [Infinity, 6]] as const;
const watch = (tell: () => void) => {
  window.addEventListener("resize", tell);
  return () => window.removeEventListener("resize", tell);
};
const room = () => ROOM.find(([to]) => window.innerWidth < to)![1];

interface Props {
  /** The ayah, as "55:1". */
  of: string;
  arabic: string;
  en: string;
  /** Whose voice it is in. */
  by: string;
  full: boolean;
  /** Whether it can be seen, and whether its reciter is heard. */
  inside: boolean;
  heard: boolean;
  /** How long it takes while nothing is heard, in seconds. */
  lasts: number;
}

/**
 * A piece of the mushaf, with its frame and the name of its surah. The words of
 * an ayah are written on it as they are recited, each over what it means, and
 * when a line is full the next one takes its place.
 */
export default function Leaf({ of, arabic, en, by, full, inside, heard, lasts }: Props) {
  const [surah, number] = of.split(":").map(Number);
  const { means, at } = (WORDS as Record<string, { means: string[]; at: number[] }>)[of];
  const most = useSyncExternalStore(watch, room, () => 5);
  const [upto, setUpto] = useState(0);

  const lines = useMemo(() => {
    const words = arabic.split(" ").map((text, i) => ({ text, means: means[i], i }));
    // As even as they can be, so that no word is left alone.
    const many = Math.ceil(words.length / most);
    return Array.from({ length: many }, (_, l) => words.slice(Math.round((l * words.length) / many), Math.round(((l + 1) * words.length) / many)));
  }, [arabic, means, most]);

  useEffect(() => {
    if (!full || !inside) return;
    const begun = performance.now();
    const step = () => {
      if (document.hidden) return;
      const far = heard ? sound.far() : (performance.now() - begun) / 1000 / lasts;
      // Between two ayahs nothing is heard, and the last one stays.
      if (heard && !sound.now.reciting) return;
      setUpto(at.filter((from) => far >= from).length);
    };
    const turn = setInterval(step, 70);
    return () => clearInterval(turn);
  }, [at, full, inside, heard, lasts]);

  const now = full ? upto : arabic.split(" ").length;
  const line = Math.max(0, lines.findIndex((l) => l.at(-1)!.i >= now - 1));
  return (
    <div className="piece" data-long={en.length > 150 || undefined}>
      <div className="piece-sheet">
        <span className="piece-name">
          {["", "-dark"].map((t) => <Image key={t} src={`/madani-surah-header${t}.svg`} alt="" fill unoptimized className={t ? "by-night" : "by-day"} draggable={false} />)}
          <span lang="ar" dir="rtl" className="arabic">سُورَةُ {SURAHS[surah - 1].arabic}</span>
        </span>
        {/* It is read as one, whatever is written of it now. */}
        <p lang="ar" dir="rtl" className="piece-all">{arabic}</p>
        <div key={line} aria-hidden dir="rtl" className="piece-line">
          {lines[line].map((w) => (
            <span key={w.i} className="piece-word" data-on={w.i < now || undefined} data-now={(full && w.i === now - 1) || undefined}>
              <span lang="ar" className="arabic">{w.text}</span>
              <small dir="ltr">{w.means}</small>
            </span>
          ))}
          {line === lines.length - 1 && <span className="piece-mark" data-on={now >= means.length || undefined}>{number.toLocaleString("ar-EG")}</span>}
        </div>
        {lines.length > 1 && <span aria-hidden className="piece-lines">{lines.map((l, i) => <i key={i} data-on={i === line || undefined} style={{ "--w": l.length } as CSSProperties} />)}</span>}
      </div>
      <p className="piece-en"><b>{SURAHS[surah - 1].name} {surah}:{number}</b><i>{by}</i><span>{en}</span></p>
    </div>
  );
}
