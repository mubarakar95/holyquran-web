import type { Metadata } from "next";
import Sky from "@/components/glass/Sky";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";
import { LANGUAGES } from "@/lib/languages";
import { SPOKEN } from "@/lib/recordings";
import { EDITIONS } from "@/lib/translations";
import { RECITERS } from "@/lib/types";

export const metadata: Metadata = {
  title: "About and sources",
  description: `What ${SITE_NAME} is, and where its translations and recitations come from.`,
  alternates: { canonical: "/about" },
};

/** Whose photograph it is, who made it, under what licence, and its file at Wikimedia Commons. */
const FACES = [
  ["Mishary Rashid Alafasy", "given by the reciter", "CC BY-SA 4.0", "Mishary Rashid Alafasy portrait brown background.jpg"],
  ["Abdurrahman As-Sudais", "Prime Minister’s Office of India", "GODL-India", "Abdul-Rahman Al-Sudais (Cropped, 2011).jpg"],
  ["Ali Al-Hudaify", "Km. Jahiruddin Md. Babur", "CC BY-SA 4.0", "Huthaify.jpg"],
  ["Mahmoud Khalil Al-Husary", "Zubairkhan1", "public domain", "Hussary.jpg"],
  ["Mohamed Siddiq El-Minshawi", "photographer not known", "public domain", "Elminshwey.jpg"],
  ["Ahmed ibn Ali al-Ajamy", "أحمد زين", "CC BY-SA 3.0", "Ahmad bin Ali Al-Ajmi.png"],
  ["Saud Ash-Shuraim", "Vice President’s Secretariat of India", "GODL-India", "The IMAM of Holy Mosque in Makka Al Mukarramah, Saudi Arabia, Sheikh Dr. Saud Bin Ibrahem Al Shuraim meeting the Vice President, Shri Mohd. Hamid Ansari, in New Delhi on March 03, 2012 (cropped).jpg"],
  ["Abdullah Al-Matrood", "author not known", "CC BY-SA 4.0", "Abdullah Al Matroud.jpg"],
] as const;

const ENGLISH_NAMES: Record<string, string> = { en: "English", ml: "Malayalam", ...Object.fromEntries(LANGUAGES.map((l) => [l.code, l.english])) };
const spokenIn = Object.entries(SPOKEN).map(([code, { reader }]) => ({ language: ENGLISH_NAMES[code], reader }));

export default function AboutPage() {
  return (
    <>
    <Sky aura="sage" />
    <header className="stage-head"><h1 className="stage-title">About {SITE_NAME}</h1></header>
    <div className="leaf">
    <article className="prose main-scroll scrolls" tabIndex={0}>
      <p>{SITE_DESCRIPTION}</p>
      <p>
        In our address, .si stands for superintelligence, put to one good use: helping people learn the Quran. Today that is an AI that follows a recitation word by word and marks a slip.
        It runs on your own device, and it can be wrong, so keep reciting to a teacher. It does not explain or interpret the Quran.
      </p>

      <div className="prose-columns">
      <section>
      <h2>Translations</h2>
      <p>A translation carries meanings of the Quran, not the Quran itself. For rulings or study, ask a qualified teacher.</p>
      <ul>
        {Object.values(EDITIONS).map((e) => <li key={e.id}>{e.name}: {e.by}</li>)}
        {LANGUAGES.map((l) => <li key={l.code}>{l.english}: {l.by}</li>)}
      </ul>
      <p>
        They are supplied by <a href="https://alquran.cloud">Al Quran Cloud</a>. The meanings of single words come from{" "}
        <a href="https://quran.com">Quran.com</a>, except those in Malayalam.
      </p>

      </section>
      <section>
      <h2>Recitations</h2>
      <ul>
        {RECITERS.map((r) => <li key={r.id}>{r.name}</li>)}
      </ul>
      <p>
        The Arabic recordings are streamed from the Islamic Network, <a href="https://quran.com">Quran.com</a> and <a href="https://everyayah.com">EveryAyah</a>.
      </p>
      <p>
        The meaning can be heard in {spokenIn.length} languages, each ayah before its recitation or by itself. The recordings are those of other readers, and some may follow another
        translation than the one that is shown:
      </p>
      <ul>
        {spokenIn.map(({ language, reader }) => <li key={language}>{language}: {reader}</li>)}
      </ul>
      <p>
        The Malayalam is from <a href="https://lalithasaram.net">Lalithasaram</a>, and the others from the Islamic Network.
      </p>

      <p>Photographs of the reciters, each cut to a square, are from <a href="https://commons.wikimedia.org">Wikimedia Commons</a>:</p>
      <ul>
        {FACES.map(([name, by, licence, file]) => <li key={name}><a href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`}>{name}</a>: {by}, {licence}</li>)}
      </ul>

      </section>
      <section>
      <h2>Recitation check</h2>
      <p>
        Your voice is checked by <a href="https://github.com/yazinsai/tilawa">Tilawa</a>, an open-source model by yazinsai, which runs in your own
        browser. No sound is recorded or sent. It looks for words that are left out, added or changed, not at tajweed, and it can be wrong, so keep reciting to a teacher.
        It follows the Uthmani text of the <a href="https://tanzil.net">Tanzil Project</a>.
      </p>

      </section>
      <section>
      <h2>What is kept about you</h2>
      <p>
        Bookmarks, settings, the ayahs you have read and the place you reached are kept in your own browser. If you sign in under Learn or Similar verses, your progress there is
        also saved to your account.
      </p>
      </section>
      </div>
    </article>
    </div>
    </>
  );
}
