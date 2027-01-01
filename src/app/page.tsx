import type { Metadata } from "next";
import Landing from "@/components/landing/Landing";
import { COURT, TERRACE } from "@/components/landing/passages";
import { arabicOf, getAyahs, getWords, PAIRS } from "@/lib/quran";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";
import "./journey/journey.css";
import "./phone.css";
import "./bar.css";
import "./landing.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Each word of an ayah, with its meaning in Malayalam. Where several words have one meaning together, each of them has it. */
const wordsOf = (key: string) => {
  const [surah, number] = key.split(":").map(Number);
  const said = arabicOf(surah, number).split(/\s+/).filter(Boolean);
  const ml = (getWords(surah, number) ?? []).flatMap((w) => w.arabic.split(" ").map(() => w.ml ?? ""));
  return { key, words: said.map((arabic, i) => ({ arabic, ml: ml[i] ?? "" })) };
};
/** Said of Yusuf, and with one word more of Musa. */
const PAIR = [[12, 22], [28, 14]] as const;

/** Without the marks that change with what comes after a word. */
const bare = (word: string) => word.replace(/[\u0653\u06d6-\u06ed]/g, "");

/** Whether the film has been seen in this tab, told to landing.css before anything is drawn. */
const FILM_SCRIPT = `try{if(sessionStorage.getItem("film-seen"))document.documentElement.dataset.film="off"}catch(e){}`;

const one = async (surah: number, number: number) => {
  const [{ key, arabic, en, ml }] = await getAyahs(surah, number, number);
  return { key, arabic, en, ml };
};

export default async function FirstPage() {
  const [easy, fatihah, baqarah] = await Promise.all([one(54, 17), getAyahs(1), getAyahs(2, 1, 5)]);
  const heard = Object.fromEntries(await Promise.all([...COURT.flat(), "17:1", "96:1", "96:2"].map(async (key) => {
    const [surah, ayah] = key.split(":").map(Number);
    const { arabic, en } = await one(surah, ayah);
    return [key, { arabic, en }] as const;
  })));
  const terrace = TERRACE.map(wordsOf);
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
      <script dangerouslySetInnerHTML={{ __html: FILM_SCRIPT }} />
      <noscript><style>{".film-over{display:none}"}</style></noscript>
      <Landing
        terrace={terrace}
        easy={easy}
        pair={pair}
        pairs={PAIRS}
        cover={arabicOf(56, 77)}
        heard={heard}
        said={[1, 2].map((n) => arabicOf(112, n))}
        opening={[fatihah, baqarah].map((ayahs, i) => ({ name: SURAHS[i].arabic, ayahs: ayahs.map((a) => a.arabic) }))}
      />
    </>
  );
}
