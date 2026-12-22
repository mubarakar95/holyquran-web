import Link from "next/link";
import type { Metadata } from "next";
import Qalam from "@/components/glass/Qalam";
import Sky from "@/components/glass/Sky";
import AyahJump from "@/components/site/AyahJump";
import PlayButton from "@/components/site/PlayButton";
import Reading from "@/components/site/Reading";
import ReadingHero from "@/components/site/ReadingHero";
import ReadingTracker from "@/components/site/ReadingTracker";
import StudyPanel from "@/components/site/StudyPanel";
import SurahNav from "@/components/site/SurahNav";
import Turn from "@/components/site/Turn";
import { auraStyle } from "@/lib/aura";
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
    description: `Read and listen to Surah ${s.name}, ${s.meaning}: all ${s.ayahs} ayahs in Arabic with English and Malayalam translations.`,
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
    <div className="wide pt-2" style={auraStyle(aura)}>
      <Sky aura={aura} />
      <ReadingTracker />
      <ReadingHero aura={aura} number={s.id} title={s.name} note={`${s.meaning}, ${s.ayahs} ayahs`} arabic={s.arabic} ayahs={ayahs}>
        <PlayButton from={`${s.id}:1`} what="surah" />
        <Link href={`/page/${s.page}`} prefetch={false} className="chip on-aura"><Qalam name="mushaf" size={18} /> Mushaf</Link>
        <AyahJump surah={s.id} ayahs={s.ayahs} />
      </ReadingHero>
      <div className="reading-page">
        <SurahNav current={s.id} />
        <div className="min-w-0">
          <Reading ayahs={ayahs} />
          <Turn what="surah" previous={step(s.id - 1)} next={step(s.id + 1)} />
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
    </div>
  );
}

const JuzLink = ({ n }: { n: number }) => <Link href={`/juz/${n}`} prefetch={false} className="underline underline-offset-3">{n}</Link>;

function ordinal(n: number) {
  const end = n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${end}`;
}
