"use client";

import { useEffect, useRef } from "react";
import { IconButton } from "@/components/glass/kit";
import { moves } from "@/lib/light";
import { SURAHS } from "@/lib/surahs";
import { useVoices } from "@/lib/spoken";
import type { AudioMode, PageData } from "@/lib/types";

interface Props {
  ayahs: PageData["ayahs"];
  translations: Map<string, string> | null;
  /** The ayah that is lit on the page. */
  current: string | null;
  onPick: (key: string) => void;
  onPlay: (key: string, mode: AudioMode) => void;
  onOpen: (key: string) => void;
  /** Recites an ayah, and nothing after it. */
  onOnly: (key: string) => void;
}

/** Beside a single page, what it says. The two light up together. */
export default function Meaning({ ayahs, translations, current, onPick, onPlay, onOpen, onOnly }: Props) {
  const { tongue: { code, rtl, english }, spoken } = useVoices();
  const pane = useRef<HTMLDivElement>(null);
  const first = ayahs[0];
  const page = first && `${first.surah.number}:${first.numberInSurah}`;

  useEffect(() => {
    pane.current?.scrollTo({ top: 0 });
  }, [page]);

  useEffect(() => {
    const box = pane.current;
    const row = current && box?.querySelector<HTMLElement>(`[data-key="${current}"]`);
    if (!box || !row) return;
    const [a, b] = [box.getBoundingClientRect(), row.getBoundingClientRect()];
    if (b.top < a.top || b.bottom > a.bottom) box.scrollBy({ top: b.top - a.top - 24, behavior: moves() ? "smooth" : "auto" });
  }, [current]);

  return (
    <section className="leaf meaning" aria-label="The meaning of this page">
      <div ref={pane} className="scrolls" tabIndex={0}>
        {ayahs.map((a) => {
          const key = `${a.surah.number}:${a.numberInSurah}`;
          const surah = SURAHS[a.surah.number - 1];
          return (
            <div key={key}>
              {(a === first || a.numberInSurah === 1) && (
                <h2 className="meaning-surah">
                  {surah.name} <span className="font-normal text-[var(--muted)]">{surah.meaning}</span>
                  <span lang="ar" className="arabic">{surah.arabic}</span>
                </h2>
              )}
              <article data-key={key} className={`meaning-ayah ${key === current ? "on" : ""}`} onClick={() => onPick(key)}>
                <div className="flex items-center">
                  <button type="button" className="ayah-only mr-auto" title={`Recite ${key} only`} aria-label={`Recite ${key} only`} onClick={(e) => (e.stopPropagation(), onOnly(key))}>{key}</button>
                  <span className="contents" onClick={(e) => e.stopPropagation()}>
                    <IconButton icon="play" size={19} label={`Play ${key} in Arabic`} onClick={() => onPlay(key, "arabic")} />
                    {spoken && <IconButton icon="headphones" size={19} label={`Play ${key} in ${english}`} onClick={() => onPlay(key, "meaning")} />}
                    <IconButton icon="layers" size={19} label={`${key} word by word`} onClick={() => onOpen(key)} />
                  </span>
                </div>
                <p lang={code} dir={rtl ? "rtl" : "ltr"}>{translations?.get(key) ?? "…"}</p>
              </article>
            </div>
          );
        })}
      </div>
    </section>
  );
}
