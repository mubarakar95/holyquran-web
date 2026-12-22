import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Sky from "@/components/glass/Sky";
import AyahRow from "@/components/site/AyahRow";
import Turn from "@/components/site/Turn";
import { auraStyle } from "@/lib/aura";
import { arabicOf, getAyahs, getSimilar, getWords } from "@/lib/quran";
import { inSurahHref, surahHref } from "@/lib/search";
import { SITE_URL } from "@/lib/site";
import { juzOf, SURAHS } from "@/lib/surahs";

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
    <div className="mx-auto max-w-[800px] px-3.5 pt-6" style={auraStyle(aura)}>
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
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h1 className="text-[clamp(24px,4vw,34px)] leading-tight font-bold tracking-[-0.03em] tabular-nums">{s.name} {ayah.key}</h1>
          <p className="text-[14px] text-[var(--muted)] tabular-nums">
            {s.meaning}, ayah {number} of {s.ayahs}, <Link href={`/juz/${juzOf(s.id, number)}`} prefetch={false} className="underline underline-offset-3">juz {juzOf(s.id, number)}</Link>
          </p>
        </div>
        <Link href={inSurahHref(ayah.key)} className="chip">Read in its surah</Link>
      </div>

      <div className="card reading"><AyahRow ayah={ayah} /></div>

      {words && (
        <section className="card mt-2 p-5 max-sm:p-4">
          <h2 className="mb-3 text-[16px] font-bold tracking-tight">Word by word</h2>
          <ul dir="rtl" className="words">
            {words.map((w, i) => (
              <li key={i}>
                <span lang="ar" className="arabic block text-[27px] leading-[1.9]">{w.arabic}</span>
                <span lang="ml" dir="ltr" className="block text-[14px] leading-snug text-[var(--muted)]">{w.ml}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {similar.length > 0 && (
        <section className="card mt-2 p-5 max-sm:p-4">
          <h2 className="text-[16px] font-bold tracking-tight">Similar verses</h2>
          <p className="text-[14px] text-[var(--muted)]">Easily mixed up with this one when reciting from memory.</p>
          <ul className="mt-2 divide-y divide-[var(--hairline)]">
            {similar.map(({ key, note }) => {
              const [a, b] = key.split(":").map(Number);
              return (
                <li key={key} className="py-3">
                  <Link href={surahHref(a, b)} prefetch={false} className="block">
                    <span className="text-[14px] font-semibold tabular-nums">{SURAHS[a - 1].name} {key}</span>
                    <span lang="ar" className="arabic verse block !text-[23px]">{arabicOf(a, b)}</span>
                  </Link>
                  {note && <p className="mt-1 text-[14px] leading-relaxed text-[var(--muted)]">{note}</p>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Turn what="ayah" previous={step(number - 1)} next={step(number + 1)} />
    </div>
  );
}
