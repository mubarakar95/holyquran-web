import Link from "next/link";
import type { Metadata } from "next";
import AuraCard from "@/components/glass/AuraCard";
import Sky from "@/components/glass/Sky";
import PlayButton from "@/components/site/PlayButton";
import Reading from "@/components/site/Reading";
import ReadingTracker from "@/components/site/ReadingTracker";
import Turn from "@/components/site/Turn";
import { auraStyle } from "@/lib/aura";
import { getAyahs } from "@/lib/quran";
import { surahHref } from "@/lib/search";
import { JUZ_STARTS, spansOfJuz } from "@/lib/surahs";

type Props = { params: Promise<{ juz: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => JUZ_STARTS.map((_, i) => ({ juz: `${i + 1}` }));

const reach = (n: number) => {
  const spans = spansOfJuz(n);
  const last = spans[spans.length - 1];
  return `${spans[0].surah.name} ${spans[0].surah.id}:${spans[0].from} to ${last.surah.name} ${last.surah.id}:${last.to}`;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const n = +(await params).juz;
  return {
    title: `Juz ${n}`,
    description: `Read and listen to juz ${n} of the Quran, ${reach(n)}, with English and Malayalam translations.`,
    alternates: { canonical: `/juz/${n}` },
  };
}

const step = (n: number) => (JUZ_STARTS[n - 1] ? { href: `/juz/${n}`, label: `Juz ${n}` } : undefined);

export default async function JuzPage({ params }: Props) {
  const n = +(await params).juz;
  const parts = await Promise.all(spansOfJuz(n).map(async (span) => ({ ...span, ayahs: await getAyahs(span.surah.id, span.from, span.to) })));

  return (
    <div className="mx-auto max-w-[900px] px-3.5 pt-4" style={auraStyle("sky")}>
      <Sky aura="sky" />
      <ReadingTracker />
      <AuraCard aura="sky" radius={28} className="mb-2 p-5 sm:p-6">
        <h1 className="text-[clamp(26px,4.4vw,38px)] leading-tight font-bold tracking-[-0.03em]">Juz {n}</h1>
        <p className="mb-5 text-[15px] tabular-nums">{reach(n)}</p>
        <PlayButton from={parts[0].ayahs[0].key} what="juz" />
      </AuraCard>
      {parts.map(({ surah, ayahs }) => (
        <section key={surah.id} className="mb-2">
          <h2 className="flex items-baseline justify-between px-3 pt-4 pb-2">
            <Link href={surahHref(surah.id)} prefetch={false} className="text-[18px] font-bold tracking-tight">{surah.name}</Link>
            <span lang="ar" className="arabic text-[25px]">{surah.arabic}</span>
          </h2>
          <Reading ayahs={ayahs} />
        </section>
      ))}
      <Turn what="juz" previous={step(n - 1)} next={step(n + 1)} />
    </div>
  );
}
