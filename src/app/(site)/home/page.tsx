import Link from "next/link";
import type { Metadata } from "next";
import AuraCard from "@/components/glass/AuraCard";
import { Bead } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import AyahRow from "@/components/site/AyahRow";
import ContinueReading from "@/components/site/ContinueReading";
import HomeSky from "@/components/site/HomeSky";
import HomeFigures from "@/components/site/HomeFigures";
import Listen from "@/components/site/Listen";
import MushafCard from "@/components/site/MushafCard";
import ThisWeek from "@/components/site/ThisWeek";
import Today from "@/components/site/Today";
import { ayahOfTheDay } from "@/lib/daily";
import { getAyahs, pairOfTheDay, PAIRS } from "@/lib/quran";
import { surahHref } from "@/lib/search";
import { HOME, SITE_NAME, SITE_URL } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";

// For the ayah and the pair of the day.
export const revalidate = 3600;
export const metadata: Metadata = { alternates: { canonical: HOME } };

export default async function HomePage() {
  const [surah, number] = ayahOfTheDay();
  const [ayah] = await getAyahs(surah, number, number);
  const pair = pairOfTheDay();

  return (
    <>
      <HomeSky />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: SITE_NAME,
            url: SITE_URL,
            potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/search?q={query}`, "query-input": "required name=query" },
          }),
        }}
      />
      <header className="stage-head">
        <div className="home-title">
          <h1 className="stage-title">Assalamu alaikum</h1>
          <Today />
        </div>
        <HomeFigures pairs={PAIRS} />
      </header>

      <div className="home">
        <ContinueReading className="at-go" />
        <section className="card panel reading at-ayah">
          <div className="panel-head !px-0">
            <h2>Ayah of the day</h2>
            <Link href={surahHref(surah)} prefetch={false} className="text-[13px] text-[var(--muted)]">{SURAHS[surah - 1].name}</Link>
          </div>
          <div className="scrolls main-scroll -mx-6 !px-6 max-sm:-mx-4 max-sm:!px-4" tabIndex={0}><AyahRow ayah={ayah} /></div>
        </section>
        <ThisWeek className="at-week" />
        <section className="card panel at-pair">
          <div className="panel-head">
            <h2>Can you tell these two apart?</h2>
            <Link href="/mushtabihat" className="chip"><Qalam name="compare" size={17} nuqta="var(--mid)" /> Practise {PAIRS} pairs</Link>
          </div>
          <div className="scrolls grid content-start gap-x-6 pb-3 sm:grid-cols-2">
            {pair.map((p) => (
              <Link key={p.key} href={surahHref(p.surah, p.ayah)} prefetch={false} className="border-[var(--hairline)] py-1 max-sm:[&+a]:border-t sm:[&+a]:border-l sm:[&+a]:pl-6">
                <span className="text-[13px] text-[var(--muted)] tabular-nums">{SURAHS[p.surah - 1].name} {p.key}</span>
                <span lang="ar" className="arabic verse block">{p.arabic}</span>
              </Link>
            ))}
          </div>
        </section>
        <MushafCard className="at-mushaf" />
        <Listen className="at-listen" />
        <AuraCard aura="spark" href="/learn" radius={28} className="at-learn p-4">
          <span className="flex h-full items-end justify-between gap-3">
            <span>
              <span className="block text-[19px] leading-tight font-bold tracking-[-0.03em]">Learn the words</span>
              <span className="mt-0.5 block text-[13px]">Flash cards and quizzes</span>
            </span>
            <Bead icon="cards" size={44} />
          </span>
        </AuraCard>
      </div>
    </>
  );
}
