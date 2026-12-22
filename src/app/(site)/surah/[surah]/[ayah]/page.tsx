import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Sky from "@/components/glass/Sky";
import AuraCard from "@/components/glass/AuraCard";
import Qalam from "@/components/glass/Qalam";
import AyahActions from "@/components/site/AyahActions";
import ReadingTracker from "@/components/site/ReadingTracker";
import Turn from "@/components/site/Turn";
import { auraStyle } from "@/lib/aura";
import { arabicOf, getAyahs, getSimilar, getWords } from "@/lib/quran";
import { inSurahHref, surahHref } from "@/lib/search";
import { SITE_URL } from "@/lib/site";
import { juzOf, SURAHS } from "@/lib/surahs";
import { EDITIONS } from "@/lib/translations";

type Props = { params: Promise<{ surah: string; ayah: string }> };

// There are 6,236: each is built when it is first asked for, and kept.
export const generateStaticParams = () => [];

async function find(params: Props["params"]) {
  const { surah, ayah } = await params;
  const s = /^\d+$/.test(surah) ? SURAHS[+surah - 1] : undefined;
  if (!s || !/^[1-9]\d*$/.test(ayah) || +ayah > s.ayahs) notFound();
  return { s, number: +ayah };
}

const shorten = (text: string, most: number) => (text.length > most ? `${text.slice(0, text.lastIndexOf(" ", most))}…` : text);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { s, number } = await find(params);
  const [ayah] = await getAyahs(s.id, number, number);
  return {
    title: `${s.name} ${s.id}:${number}`,
    description: shorten(ayah.en, 155),
    alternates: { canonical: surahHref(s.id, number) },
  };
}

export default async function AyahPage({ params }: Props) {
  const { s, number } = await find(params);
  const [ayah] = await getAyahs(s.id, number, number);
  const words = getWords(s.id, number);
  const similar = getSimilar(ayah.key);
  const aura = s.madinan ? "sage" : "clay";
  const step = (n: number) => (n >= 1 && n <= s.ayahs ? { href: surahHref(s.id, n), label: `${s.name} ${s.id}:${n}` } : undefined);
  const trail = [
    { name: "Quran", item: `${SITE_URL}/` },
    { name: s.name, item: SITE_URL + surahHref(s.id) },
    { name: ayah.key, item: SITE_URL + surahHref(s.id, number) },
  ];

  return (
    <div data-ayah={ayah.key} className="wide pt-2" style={auraStyle(aura)}>
      <Sky aura={aura} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, ...t })),
          }),
        }}
      />
      <ReadingTracker />
      <AuraCard aura={aura} radius={36} className="mb-2 px-5 py-5 sm:px-8 sm:py-7">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div>
              <h1 className="text-[clamp(26px,3vw,46px)] leading-none font-bold tracking-[-0.04em] tabular-nums">{s.name} {ayah.key}</h1>
              <p className="mt-2 text-[15px] tabular-nums">
                {s.meaning}, ayah {number} of {s.ayahs}, <Link href={`/juz/${juzOf(s.id, number)}`} prefetch={false} className="underline underline-offset-3">juz {juzOf(s.id, number)}</Link>
              </p>
            </div>
            <div className="on-aura-actions"><AyahActions ayah={ayah.key} page={ayah.page} /></div>
          </div>
          <p lang="ar" data-copy className="arabic py-6 text-center text-[clamp(30px,3.5vw,56px)] leading-[2.1]">{ayah.arabic}</p>
        </div>
        <Link href={inSurahHref(ayah.key)} className="chip on-aura"><Qalam name="lines" size={18} /> Read in its surah</Link>
      </AuraCard>

      <div className="ayah-page">
        <div className="min-w-0 space-y-2">
          <div className="grid gap-2 md:grid-cols-2">
            <section className="card p-5 sm:p-6">
              <h2 className="mb-2 text-[14px] text-[var(--muted)]">{EDITIONS.en.name}, {EDITIONS.en.by}</h2>
              <p lang="en" data-copy className="ayah-meaning !mt-0 !text-[calc(var(--meaning-size,17px)+2px)]">{ayah.en}</p>
            </section>
            <section className="card p-5 sm:p-6">
              <h2 className="mb-2 text-[14px] text-[var(--muted)]">{EDITIONS.ml.name}, {EDITIONS.ml.by}</h2>
              <p lang="ml" data-copy className="ayah-meaning !mt-0 !leading-[1.85] !text-[calc(var(--meaning-size,17px)+1px)]">{ayah.ml}</p>
            </section>
          </div>
          {words && (
            <section className="card p-5 sm:p-6">
              <h2 className="mb-3 text-[16px] font-bold tracking-tight">Word by word</h2>
              <ul dir="rtl" className="words">
                {words.map((w, i) => (
                  <li key={i}>
                    <span lang="ar" className="arabic block text-[30px] leading-[1.9]">{w.arabic}</span>
                    <span lang="ml" dir="ltr" className="block text-[14px] leading-snug text-[var(--muted)]">{w.ml}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="min-w-0 space-y-2">
          <section className="card p-5 sm:p-6">
            <h2 className="text-[16px] font-bold tracking-tight">Similar verses</h2>
            {similar.length === 0 ? (
              <p className="mt-1 text-[14px] leading-relaxed text-[var(--muted)]">None are listed for this ayah.</p>
            ) : (
              <ul className="mt-1 divide-y divide-[var(--hairline)]">
                {similar.map(({ key, note }) => {
                  const [a, b] = key.split(":").map(Number);
                  return (
                    <li key={key} className="py-3">
                      <Link href={surahHref(a, b)} prefetch={false} className="block">
                        <span className="text-[14px] font-semibold tabular-nums">{SURAHS[a - 1].name} {key}</span>
                        <span lang="ar" className="arabic verse block !text-[24px]">{arabicOf(a, b)}</span>
                      </Link>
                      {note && <p className="mt-1 text-[14px] leading-relaxed text-[var(--muted)]">{note}</p>}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <section className="card p-5 sm:p-6">
            <h2 className="mb-1 text-[16px] font-bold tracking-tight">Around it</h2>
            <ul className="divide-y divide-[var(--hairline)]">
              {[number - 1, number + 1].filter((n) => n >= 1 && n <= s.ayahs).map((n) => (
                <li key={n}>
                  <Link href={surahHref(s.id, n)} prefetch={false} className="block py-3">
                    <span className="text-[14px] font-semibold tabular-nums">{n < number ? "Before" : "After"}, {s.id}:{n}</span>
                    <span lang="ar" className="arabic verse line-clamp-2 !text-[22px]">{arabicOf(s.id, n)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <Turn what="ayah" previous={step(number - 1)} next={step(number + 1)} />
        </div>
      </div>
    </div>
  );
}
