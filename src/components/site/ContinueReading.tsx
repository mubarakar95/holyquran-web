"use client";

import AuraCard from "@/components/glass/AuraCard";
import DotNumber from "@/components/glass/DotNumber";
import { Bead } from "@/components/glass/kit";
import { auraOfSurah } from "@/lib/aura";
import { useLastRead } from "@/lib/reading";
import { useRecord } from "@/lib/record";
import { inSurahHref, surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import DotArc from "./DotArc";

/** Back to where the reader was, or to the beginning. */
export default function ContinueReading({ className = "" }: { className?: string }) {
  const last = useLastRead();
  const { inSurah } = useRecord();
  const surah = SURAHS[last ? +last.split(":")[0] - 1 : 0] ?? SURAHS[0];
  const read = inSurah[surah.id - 1];
  return (
    <AuraCard
      aura={auraOfSurah(surah.id)}
      core={{ at: [0.5, 0.44], share: [0.74, 0.52] }}
      href={last ? inSurahHref(last) : surahHref(1)}
      radius={28}
      className={`continue ${className}`}
    >
      <span className="absolute top-4 left-4 text-[15px] font-bold tracking-tight">{last ? "Continue reading" : "Start reading"}</span>
      <span className="absolute top-3 right-3"><Bead icon="arrowRight" size={40} /></span>
      <span className="absolute top-[44%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-white">
        <DotArc share={read / surah.ayahs} size={172}>
          <span className="flex flex-col items-center gap-2">
            <DotNumber text={`${read}`} height={46} />
            <span className="text-[13px]">of {surah.ayahs} ayahs</span>
          </span>
        </DotArc>
      </span>
      <span className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-3">
        <span>
          <span className="block text-[clamp(24px,2.2vw,34px)] leading-none font-bold tracking-[-0.035em]">{surah.name}</span>
          <span className="mt-1.5 block text-[15px]">{last ? `You are at ayah ${last.split(":")[1]}` : surah.meaning}</span>
        </span>
        <span lang="ar" className="arabic text-[32px] leading-[1.4]">{surah.arabic}</span>
      </span>
    </AuraCard>
  );
}
