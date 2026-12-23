import type { Metadata } from "next";
import Landing from "@/components/landing/Landing";
import { arabicOf, getAyahs, getWords, PAIRS } from "@/lib/quran";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** With hardship goes ease. */
const WORDS = [94, 5] as const;
/** Said of Yusuf, and with one word more of Musa. */
const PAIR = [[12, 22], [28, 14]] as const;

/** Without the marks that change with what comes after a word. */
const bare = (word: string) => word.replace(/[\u0653\u06d6-\u06ed]/g, "");

export default async function FirstPage() {
  const [ayah] = await getAyahs(WORDS[0], WORDS[1], WORDS[1]);
  const words = getWords(...WORDS) ?? [];
  const texts = PAIR.map(([surah, number]) => arabicOf(surah, number).split(" "));
  const pair = PAIR.map(([surah, number], i) => {
    const others = new Set(texts[1 - i].map(bare));
    return { surah, ayah: number, words: texts[i].map((text) => ({ text, only: !others.has(bare(text)) })) };
  });
  return (
    <>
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
      <Landing words={words} ayah={{ key: ayah.key, en: ayah.en, ml: ayah.ml }} pair={pair} pairs={PAIRS} />
    </>
  );
}
