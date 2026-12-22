import Link from "next/link";
import type { Metadata } from "next";
import AuraCard from "@/components/glass/AuraCard";
import { Bead } from "@/components/glass/kit";
import type { QalamName } from "@/components/glass/Qalam";
import Sky from "@/components/glass/Sky";
import AyahRow from "@/components/site/AyahRow";
import ContinueReading from "@/components/site/ContinueReading";
import HomeFigures from "@/components/site/HomeFigures";
import Listen from "@/components/site/Listen";
import MushafCard from "@/components/site/MushafCard";
import QuranRuler from "@/components/site/QuranRuler";
import SurahBrowser from "@/components/site/SurahBrowser";
import ThisWeek from "@/components/site/ThisWeek";
import Today from "@/components/site/Today";
import type { AuraName } from "@/lib/aura";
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
      <Sky aura="sage" />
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
      <div className="wide pt-8 max-sm:pt-5">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-6 px-1">
          <div>
            <Today />
            <h1 className="page-title">Assalamu alaikum</h1>
          </div>
          <HomeFigures pairs={PAIRS} />
        </div>

        <QuranRuler />

        <div className="bento mt-2">
          <ContinueReading className="lg:col-span-5 lg:row-span-2" />
          <ThisWeek className="lg:col-span-4" />
          <MushafCard className="lg:col-span-3" />
          <section className="card reading ayah-of-day lg:col-span-7">
            <div className="flex items-baseline justify-between gap-3 pt-5">
              <h2 className="text-[16px] font-bold tracking-tight">Ayah of the day</h2>
              <Link href={surahHref(surah)} className="text-[14px] text-[var(--muted)]">{SURAHS[surah - 1].name}</Link>
            </div>
            <AyahRow ayah={ayah} />
          </section>

          <Practice aura="spark" href="/learn" icon="cards" title="Learn the words" note="Flash cards and quizzes on any surah, juz or page" />
          <Practice aura="orchid" href="/mushtabihat" icon="compare" title="Tell verses apart" note={`${PAIRS} pairs that are easily mixed up`} />
          <section className="card flex flex-col p-5 lg:col-span-6">
            <h2 className="text-[16px] font-bold tracking-tight">Can you tell these two apart?</h2>
            <div className="mt-2 grid flex-1 gap-x-6 sm:grid-cols-2">
              {pair.map((p) => (
                <Link key={p.key} href={surahHref(p.surah, p.ayah)} prefetch={false} className="flex flex-col border-[var(--hairline)] py-2 max-sm:[&+a]:border-t sm:[&+a]:border-l sm:[&+a]:pl-6">
                  <span lang="ar" className="arabic verse !text-[25px]">{p.arabic}</span>
                  <span className="mt-auto pt-2 text-[14px] text-[var(--muted)] tabular-nums">{SURAHS[p.surah - 1].name} {p.key}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        <Listen />
      </div>
      <SurahBrowser />
    </>
  );
}

function Practice({ aura, href, icon, title, note }: { aura: AuraName; href: string; icon: QalamName; title: string; note: string }) {
  return (
    <AuraCard aura={aura} href={href} radius={28} className="min-h-56 p-5 lg:col-span-3">
      <span className="flex h-full flex-col justify-between gap-8">
        <Bead icon={icon} size={48} />
        <span>
          <span className="block text-[clamp(20px,1.7vw,26px)] leading-tight font-bold tracking-[-0.03em]">{title}</span>
          <span className="mt-1 block text-[14px] leading-snug">{note}</span>
        </span>
      </span>
    </AuraCard>
  );
}
