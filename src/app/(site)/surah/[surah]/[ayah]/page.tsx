import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Sky from "@/components/glass/Sky";
import Qalam from "@/components/glass/Qalam";
import AyahActions from "@/components/site/AyahActions";
import ReadingTracker from "@/components/site/ReadingTracker";
import StageHead from "@/components/site/StageHead";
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
    <div data-ayah={ayah.key} className="contents">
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
      <StageHead
        title={`${s.name} ${ayah.key}`}
        note={<>{s.meaning}, ayah {number} of {s.ayahs}, <Link href={`/juz/${juzOf(s.id, number)}`} prefetch={false} className="underline underline-offset-3">juz {juzOf(s.id, number)}</Link></>}
        arabic={s.arabic}
        what="ayah"
        previous={step(number - 1)}
        next={step(number + 1)}
      >
        <AyahActions ayah={ayah.key} page={ayah.page} />
        <Link href={inSurahHref(ayah.key)} className="chip"><Qalam name="lines" size={18} /> In its surah</Link>
      </StageHead>

      <div className="ayah-page">
        <section className="leaf ayah-in-place" aria-label={`Ayah ${ayah.key} with those around it`}>
          <div className="main-scroll scrolls" tabIndex={0}>
            <Beside surah={s.id} number={number - 1} />
            <p lang="ar" data-copy className={`arabic ayah-large ${ayah.arabic.length > 260 ? "long" : ""}`}>{ayah.arabic}</p>
            <Beside surah={s.id} number={number + 1} />
          </div>
        </section>
        <section className="card panel" aria-label="Translations">
          <div className="scrolls grid gap-x-8 gap-y-5 py-5 xl:grid-cols-2">
            <div>
              <h2 className="mb-1.5 text-[13px] text-[var(--muted)]">{EDITIONS.en.name}, {EDITIONS.en.by}</h2>
              <p lang="en" data-copy className="ayah-meaning !mt-0">{ayah.en}</p>
            </div>
            <div>
              <h2 className="mb-1.5 text-[13px] text-[var(--muted)]">{EDITIONS.ml.name}, {EDITIONS.ml.by}</h2>
              <p lang="ml" data-copy className="ayah-meaning !mt-0 !leading-[1.85]">{ayah.ml}</p>
            </div>
          </div>
        </section>
        {words && (
          <section className="card panel">
            <div className="panel-head"><h2>Word by word</h2></div>
            <ul dir="rtl" className="words scrolls">
              {words.map((w, i) => (
                <li key={i}>
                  <span lang="ar" className="arabic block text-[27px] leading-[1.9]">{w.arabic}</span>
                  <span lang="ml" dir="ltr" className="block text-[13px] leading-snug text-[var(--muted)]">{w.ml}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="card panel">
          <div className="panel-head"><h2>Similar verses</h2></div>
          {similar.length === 0 ? (
            <p className="px-4 pb-4 text-[14px] leading-relaxed text-[var(--muted)]">None are listed for this ayah.</p>
          ) : (
            <ul className="scrolls divide-y divide-[var(--hairline)]">
              {similar.map(({ key, note }) => {
                const [a, b] = key.split(":").map(Number);
                return (
                  <li key={key} className="py-3">
                    <Link href={surahHref(a, b)} prefetch={false} className="block">
                      <span className="text-[14px] font-semibold tabular-nums">{SURAHS[a - 1].name} {key}</span>
                      <span lang="ar" className="arabic verse block !text-[22px]">{arabicOf(a, b)}</span>
                    </Link>
                    {note && <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">{note}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/** The ayah before or after, faint, so that the one that is open is seen in its place. */
function Beside({ surah, number }: { surah: number; number: number }) {
  if (number < 1 || number > SURAHS[surah - 1].ayahs) return null;
  return (
    <Link href={surahHref(surah, number)} prefetch={false} lang="ar" className="arabic ayah-beside" aria-label={`Ayah ${surah}:${number}`}>
      {arabicOf(surah, number)}
    </Link>
  );
}
