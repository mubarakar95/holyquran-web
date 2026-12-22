import Link from "next/link";
import type { Metadata } from "next";
import Qalam from "@/components/glass/Qalam";
import Sky from "@/components/glass/Sky";
import JuzNav from "@/components/site/JuzNav";
import PlayButton from "@/components/site/PlayButton";
import Reading from "@/components/site/Reading";
import ReadingHero from "@/components/site/ReadingHero";
import ReadingTracker from "@/components/site/ReadingTracker";
import StudyPanel from "@/components/site/StudyPanel";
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

  const ayahs = parts.flatMap((p) => p.ayahs);
  const [first, last] = [ayahs[0], ayahs[ayahs.length - 1]];

  return (
    <div className="wide pt-2" style={auraStyle("sky")}>
      <Sky aura="sky" />
      <ReadingTracker />
      <ReadingHero aura="sky" number={n} title={`Juz ${n}`} note={reach(n)} ayahs={ayahs}>
        <PlayButton from={first.key} what="juz" />
        <Link href={`/page/${first.page}`} prefetch={false} className="chip on-aura"><Qalam name="mushaf" size={18} /> Mushaf</Link>
      </ReadingHero>
      <div className="reading-page">
        <JuzNav current={n} parts={parts.map(({ surah, from }) => ({ id: surah.id, from }))} />
        <div className="min-w-0">
          {parts.map(({ surah, ayahs: own }) => (
            <section key={surah.id} className="mb-2">
              <h2 className="flex items-baseline justify-between px-2 pt-3 pb-2 first-of-type:pt-1">
                <Link href={surahHref(surah.id)} prefetch={false} className="section-title">{surah.name}</Link>
                <span lang="ar" className="arabic text-[30px]">{surah.arabic}</span>
              </h2>
              <Reading ayahs={own} />
            </section>
          ))}
          <Turn what="juz" previous={step(n - 1)} next={step(n + 1)} />
        </div>
        <StudyPanel
          ayahs={ayahs}
          parts={parts.map(({ surah, from, to }) => ({ surah: surah.id, from, to }))}
          learn={`/learn?juz=${n}`}
          facts={[
            ["Surahs", parts.length === 1 ? parts[0].surah.name : `${parts.length}`],
            ["Ayahs", `${ayahs.length}`],
            ["Mushaf pages", `${first.page} to ${last.page}`],
          ]}
        />
      </div>
    </div>
  );
}
