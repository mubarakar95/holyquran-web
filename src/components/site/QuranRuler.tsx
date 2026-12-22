"use client";

import { useRouter } from "next/navigation";
import { useLastRead } from "@/lib/reading";
import { useRecord } from "@/lib/record";
import { inSurahHref, surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import Ruler from "./Ruler";

// By the root of its length, or al-Baqarah would leave the short surahs no height at all.
const HEIGHTS = SURAHS.map((s) => 0.1 + 0.9 * Math.sqrt(s.ayahs / 286));
const COLOUR = { madinan: "#1fa07d", makkan: "#f0713c" };

/** The whole Quran in a line, a bar to a surah, filled as far as it has been read. */
export default function QuranRuler() {
  const router = useRouter();
  const { inSurah } = useRecord();
  const last = useLastRead();
  const here = last ? +last.split(":")[0] - 1 : -1;

  return (
    <section className="card quran-ruler" aria-label="The whole Quran">
      <Ruler
        label="Surahs of the Quran"
        heights={HEIGHTS}
        fill={(i) => inSurah[i] / SURAHS[i].ayahs}
        colour={(i) => (SURAHS[i].madinan ? COLOUR.madinan : COLOUR.makkan)}
        here={here}
        text={(i) => {
          const s = SURAHS[i];
          return `${s.id}. ${s.name}, ${inSurah[i] ? `${inSurah[i]} of ${s.ayahs}` : s.ayahs} ayahs`;
        }}
        onPick={(i) => router.push(i === here && last ? inSurahHref(last) : surahHref(i + 1))}
      />
      <p className="mt-2.5 flex flex-wrap justify-between gap-x-6 gap-y-1 text-[13px] text-[var(--muted)]">
        <span>Each bar is a surah, as tall as it is long. It fills as you read.</span>
        <span className="flex gap-4">
          <span className="flex items-center gap-1.5"><i className="nuqta" style={{ background: COLOUR.makkan }} /> Makkan</span>
          <span className="flex items-center gap-1.5"><i className="nuqta" style={{ background: COLOUR.madinan }} /> Madinan</span>
        </span>
      </p>
    </section>
  );
}
