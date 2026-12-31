import Link from "next/link";
import type { Metadata } from "next";
import Qalam from "@/components/glass/Qalam";
import Sky from "@/components/glass/Sky";
import AyahJump from "@/components/site/AyahJump";
import AyahTicks from "@/components/site/AyahTicks";
import PlayButton from "@/components/site/PlayButton";
import Reading from "@/components/site/Reading";
import ReciteButton from "@/components/site/ReciteButton";
import ReadingTracker from "@/components/site/ReadingTracker";
import StageHead from "@/components/site/StageHead";
import StudyPanel from "@/components/site/StudyPanel";
import Turn from "@/components/site/Turn";
import { getAyahs } from "@/lib/quran";
import { surahHref } from "@/lib/search";
import { juzOf, SURAHS } from "@/lib/surahs";

type Props = { params: Promise<{ surah: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => SURAHS.map((s) => ({ surah: `${s.id}` }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = SURAHS[+(await params).surah - 1];
  return {
    title: `Surah ${s.name} (${s.meaning})`,
    description: `Read and listen to Surah ${s.name}, ${s.meaning}: all ${s.ayahs} ayahs in Arabic with translations in English and 24 other languages.`,
    alternates: { canonical: surahHref(s.id) },
  };
}

const step = (id: number) => (SURAHS[id - 1] ? { href: surahHref(id), label: SURAHS[id - 1].name } : undefined);

export default async function SurahPage({ params }: Props) {
  const s = SURAHS[+(await params).surah - 1];
  const ayahs = await getAyahs(s.id);
  const aura = s.madinan ? "sage" : "clay";

  const juz = [juzOf(s.id, 1), juzOf(s.id, s.ayahs)];
  const lastPage = ayahs[ayahs.length - 1].page;

  return (
    <>
      <Sky aura={aura} />
      <ReadingTracker />
      <StageHead number={s.id} title={s.name} note={`${s.meaning}, ${s.ayahs} ayahs`} arabic={s.arabic} what="surah" previous={step(s.id - 1)} next={step(s.id + 1)}>
        <PlayButton from={`${s.id}:1`} what="surah" />
        <ReciteButton from={`${s.id}:1`} />
        <Link href={`/page/${s.page}`} prefetch={false} className="chip to-mushaf" title="Open in the mushaf"><Qalam name="mushaf" size={18} /> <b>Mushaf</b></Link>
        <AyahJump surah={s.id} ayahs={s.ayahs} />
      </StageHead>
      <div className="reading-page">
        <div className="leaf">
          <div id="text" className="main-scroll scrolls" tabIndex={0} role="region" aria-label={`Surah ${s.name}`}>
            <div>
              <Reading ayahs={ayahs} />
              <Turn what="surah" previous={step(s.id - 1)} next={step(s.id + 1)} />
            </div>
          </div>
          <AyahTicks ayahs={ayahs.map((a) => a.key)} sizes={ayahs.map((a) => a.arabic.length)} />
        </div>
        <StudyPanel
          ayahs={ayahs}
          parts={[{ surah: s.id, from: 1, to: s.ayahs }]}
          learn={`/learn?surah=${s.id}`}
          facts={[
            ["Revealed in", s.madinan ? "Madinah" : "Makkah"],
            ["Order of revelation", ordinal(s.order)],
            ["Juz", juz[0] === juz[1] ? <JuzLink key={0} n={juz[0]} /> : <><JuzLink n={juz[0]} /> to <JuzLink n={juz[1]} /></>],
            ["Mushaf pages", s.page === lastPage ? s.page : `${s.page} to ${lastPage}`],
          ]}
        />
      </div>
    </>
  );
}

const JuzLink = ({ n }: { n: number }) => <Link href={`/juz/${n}`} prefetch={false} className="underline underline-offset-3">{n}</Link>;

function ordinal(n: number) {
  const end = n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${end}`;
}
