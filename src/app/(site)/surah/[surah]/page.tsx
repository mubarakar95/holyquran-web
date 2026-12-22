import Link from "next/link";
import type { Metadata } from "next";
import AuraCard from "@/components/glass/AuraCard";
import Qalam from "@/components/glass/Qalam";
import Sky from "@/components/glass/Sky";
import AyahJump from "@/components/site/AyahJump";
import PlayButton from "@/components/site/PlayButton";
import Reading from "@/components/site/Reading";
import ReadingTracker from "@/components/site/ReadingTracker";
import SurahNav from "@/components/site/SurahNav";
import Turn from "@/components/site/Turn";
import { auraStyle } from "@/lib/aura";
import { getAyahs } from "@/lib/quran";
import { surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";

type Props = { params: Promise<{ surah: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => SURAHS.map((s) => ({ surah: `${s.id}` }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = SURAHS[+(await params).surah - 1];
  return {
    title: `Surah ${s.name} (${s.meaning})`,
    description: `Read and listen to Surah ${s.name}, ${s.meaning}: all ${s.ayahs} ayahs in Arabic with English and Malayalam translations.`,
    alternates: { canonical: surahHref(s.id) },
  };
}

const step = (id: number) => (SURAHS[id - 1] ? { href: surahHref(id), label: SURAHS[id - 1].name } : undefined);

export default async function SurahPage({ params }: Props) {
  const s = SURAHS[+(await params).surah - 1];
  const ayahs = await getAyahs(s.id);
  const aura = s.madinan ? "sage" : "clay";

  return (
    <div className="with-aside" style={auraStyle(aura)}>
      <Sky aura={aura} />
      <ReadingTracker />
      <SurahNav current={s.id} />
      <div className="min-w-0">
        <AuraCard aura={aura} radius={28} className="mb-2 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[14px] font-semibold tabular-nums">Surah {s.id}</p>
              <h1 className="text-[clamp(26px,4.4vw,38px)] leading-tight font-bold tracking-[-0.03em]">{s.name}</h1>
              <p className="text-[15px]">{s.meaning}</p>
              <p className="mt-1.5 text-[14px] tabular-nums">{s.ayahs} ayahs, revealed in {s.madinan ? "Madinah" : "Makkah"}</p>
            </div>
            <p lang="ar" className="arabic shrink-0 text-[clamp(36px,7vw,60px)] leading-[1.5]">{s.arabic}</p>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <PlayButton from={`${s.id}:1`} what="surah" />
            <Link href={`/page/${s.page}`} prefetch={false} className="chip on-aura"><Qalam name="mushaf" size={18} /> Mushaf</Link>
            <AyahJump surah={s.id} ayahs={s.ayahs} />
          </div>
        </AuraCard>
        <Reading ayahs={ayahs} />
        <Turn what="surah" previous={step(s.id - 1)} next={step(s.id + 1)} />
      </div>
    </div>
  );
}
