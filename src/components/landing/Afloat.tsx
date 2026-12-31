"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { SURAHS } from "@/lib/surahs";
import WORDS from "./court-words.json";
import { sound } from "./sound";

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
 * An ayah afloat. Its words stand in a ring round the lantern that it is
 * recited from, each over what it means. The ring turns as the voice goes on, so
 * that the word which is heard is always at the front.
 */
export default function Afloat({ of, arabic, en, by, full, inside, heard, lasts }: Props) {
  const [surah, number] = of.split(":").map(Number);
  const { means, at } = (WORDS as Record<string, { means: string[]; at: number[] }>)[of];
  const words = arabic.split(" ");
  const ring = useRef<HTMLDivElement>(null);
  const [upto, setUpto] = useState(0);
  /** Where the middle of each is along the ring, by the size of the letters. */
  const [places, setPlaces] = useState<number[]>([]);

  useLayoutEffect(() => {
    const measure = () => {
      const el = ring.current;
      if (!el) return;
      const em = parseFloat(getComputedStyle(el).fontSize);
      let from = 0;
      setPlaces([...el.children].map((w) => {
        const wide = (w as HTMLElement).offsetWidth / em;
        from += wide;
        return from - wide / 2;
      }));
    };
    measure();
    void document.fonts.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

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

  // A page that keeps still has all of it, with its middle at the front.
  const now = full ? Math.max(0, upto - 1) : Math.floor((words.length - 1) / 2);
  const seen = full ? upto : words.length;
  const word = (i: number) => ({ "data-on": i < seen || undefined, "data-now": i === now || undefined, style: { "--c": places[i] ?? i * 3, "--i": i } as CSSProperties });
  return (
    <>
      {/* It is read as one, whatever is seen of it now. */}
      <p lang="ar" dir="rtl" className="afloat-all">{arabic}</p>
      <div ref={ring} aria-hidden className="afloat-ring" style={{ "--now": places[now] ?? 0 } as CSSProperties}>
        {words.map((text, i) => <span key={i} className="afloat-word" {...word(i)}><span lang="ar" dir="rtl" className="arabic">{text}</span><small>{means[i]}</small></span>)}
        <span className="afloat-word afloat-mark" {...word(words.length)} data-on={seen === words.length || undefined} data-now={undefined}><b>{number.toLocaleString("ar-EG")}</b></span>
      </div>
      <p className="afloat-told" data-long={en.length > 110 || undefined}><b>{SURAHS[surah - 1].name} {surah}:{number}</b><i>{by}</i><span>{en}</span></p>
    </>
  );
}
