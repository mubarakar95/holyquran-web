"use client";

import AuraCard from "@/components/glass/AuraCard";
import { Bead } from "@/components/glass/kit";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";

/** Back to where the reader was, or to the beginning. */
export default function ContinueReading() {
  const last = useLastRead();
  const surah = SURAHS[last ? +last.split(":")[0] - 1 : 0] ?? SURAHS[0];
  return (
    <AuraCard aura="sage" href={last ? inSurahHref(last) : surahHref(1)} className="h-full min-h-40 p-5">
      <span className="flex h-full flex-col justify-between gap-4">
        <span className="flex items-start justify-between">
          <span className="text-[14px] font-semibold">{last ? "Continue reading" : "Start reading"}</span>
          <Bead icon="arrowRight" />
        </span>
        <span className="flex items-end justify-between gap-3">
          <span>
            <span className="block text-[24px] leading-tight font-bold tracking-tight">{surah.name}</span>
            <span className="block text-[14px] tabular-nums">{last ? `Ayah ${last.split(":")[1]} of ${surah.ayahs}` : `${surah.ayahs} ayahs`}</span>
          </span>
          <span lang="ar" className="arabic text-[34px] leading-[1.4]">{surah.arabic}</span>
        </span>
      </span>
    </AuraCard>
  );
}
