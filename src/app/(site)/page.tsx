import Link from "next/link";
import type { Metadata } from "next";
import AuraCard from "@/components/glass/AuraCard";
import { Bead } from "@/components/glass/kit";
import type { QalamName } from "@/components/glass/Qalam";
import Sky from "@/components/glass/Sky";
import AyahRow from "@/components/site/AyahRow";
import ContinueReading from "@/components/site/ContinueReading";
import SearchBox from "@/components/site/SearchBox";
import SurahBrowser from "@/components/site/SurahBrowser";
import type { AuraName } from "@/lib/aura";
import { ayahOfTheDay } from "@/lib/daily";
import { getAyahs } from "@/lib/quran";
import { surahHref } from "@/lib/search";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";

// For the ayah of the day.
export const revalidate = 3600;
export const metadata: Metadata = { alternates: { canonical: "/" } };

const OFTEN: [string, string][] = [
  ["Ayat al-Kursi", surahHref(2, 255)],
  ...[18, 36, 55, 56, 67].map((n): [string, string] => [SURAHS[n - 1].name, surahHref(n)]),
  ["Juz 30", "/juz/30"],
];

export default async function HomePage() {
  const [surah, number] = ayahOfTheDay();
  const [ayah] = await getAyahs(surah, number, number);

  return (
    <div className="mx-auto max-w-[1180px] px-3.5">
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

      <section className="relative z-10 mx-auto flex max-w-[700px] flex-col items-center pt-14 pb-10 text-center max-sm:pt-9">
        <h1 className="text-[clamp(30px,5.4vw,50px)] leading-[1.08] font-bold tracking-[-0.035em] text-balance">Read the Quran, and understand it</h1>
        <p className="mt-3 mb-6 max-w-[52ch] text-[17px] leading-relaxed text-[var(--muted)] text-pretty">
          Arabic with English and Malayalam, recited by the reciter you choose.
        </p>
        <SearchBox large className="w-full" />
        <ul className="mt-3 flex flex-wrap justify-center gap-1.5">
          {OFTEN.map(([label, href]) => (
            <li key={href}><Link href={href} prefetch={false} className="chip">{label}</Link></li>
          ))}
        </ul>
      </section>

      <div className="mb-2 grid gap-2 md:grid-cols-[1.35fr_1fr]">
        <ContinueReading />
        <div className="grid grid-cols-3 gap-2">
          <Place aura="sky" href="/mushaf" icon="mushaf" title="Mushaf" note="15 lines a page" />
          <Place aura="spark" href="/learn" icon="cards" title="Learn" note="Words and quizzes" />
          <Place aura="orchid" href="/mushtabihat" icon="compare" title="Similar verses" note="Tell them apart" />
        </div>
      </div>

      <section className="card mb-10 px-5 pt-5 pb-1 max-sm:px-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[16px] font-bold tracking-tight">Ayah of the day</h2>
          <Link href={surahHref(surah)} className="text-[14px] text-[var(--muted)]">{SURAHS[surah - 1].name}</Link>
        </div>
        <AyahRow ayah={ayah} />
      </section>

      <SurahBrowser />
    </div>
  );
}

function Place({ aura, href, icon, title, note }: { aura: AuraName; href: string; icon: QalamName; title: string; note: string }) {
  return (
    <AuraCard aura={aura} href={href} radius={28} className="h-full min-h-40 p-3.5">
      <span className="flex h-full flex-col justify-between">
        <Bead icon={icon} />
        <span>
          <span className="block text-[15px] leading-tight font-bold tracking-tight">{title}</span>
          <span className="block text-[12px] leading-snug">{note}</span>
        </span>
      </span>
    </AuraCard>
  );
}
