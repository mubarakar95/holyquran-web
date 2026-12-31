import Link from "next/link";
import type { Metadata } from "next";
import Qalam from "@/components/glass/Qalam";
import Sky from "@/components/glass/Sky";
import AyahTicks from "@/components/site/AyahTicks";
import PlayButton from "@/components/site/PlayButton";
import Reading from "@/components/site/Reading";
import ReadingTracker from "@/components/site/ReadingTracker";
import StageHead from "@/components/site/StageHead";
import StudyPanel from "@/components/site/StudyPanel";
import Turn from "@/components/site/Turn";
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
    description: `Read and listen to juz ${n} of the Quran, ${reach(n)}, with translations in English and 24 other languages.`,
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
    <>
      <Sky aura="sky" />
      <ReadingTracker />
      <StageHead number={n} title={`Juz ${n}`} note={reach(n)} what="juz" previous={step(n - 1)} next={step(n + 1)}>
        <PlayButton from={first.key} what="juz" />
        <Link href={`/page/${first.page}`} prefetch={false} className="chip"><Qalam name="mushaf" size={18} /> Mushaf</Link>
      </StageHead>
      <div className="reading-page">
        <div className="leaf">
          <div id="text" className="main-scroll scrolls" tabIndex={0} role="region" aria-label={`Juz ${n}`}>
            <div>
              {parts.map(({ surah, ayahs: own }) => (
                <section key={surah.id}>
                  <h2 className="leaf-title">
                    <Link href={surahHref(surah.id)} prefetch={false}>{surah.name}</Link>
                    <span lang="ar" className="arabic text-[24px] leading-none font-normal">{surah.arabic}</span>
                  </h2>
                  <Reading ayahs={own} />
                </section>
              ))}
              <Turn what="juz" previous={step(n - 1)} next={step(n + 1)} />
            </div>
          </div>
          <AyahTicks ayahs={ayahs.map((a) => a.key)} sizes={ayahs.map((a) => a.arabic.length)} />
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
    </>
  );
}
