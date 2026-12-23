"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { Bead } from "@/components/glass/kit";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { usePlayer } from "@/components/site/Player";
import { auraStyle, type AuraName } from "@/lib/aura";
import { ambient } from "@/lib/light";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { HOME, SITE_NAME } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";
import { EDITIONS } from "@/lib/translations";
import { RECITERS } from "@/lib/types";
import Horizon from "./Horizon";
import LivePage from "./LivePage";
import { useMotion, useTracks } from "./motion";
import Ring from "./Ring";

const PLACES: [string, string][] = [["Read", HOME], ["Mushaf", "/mushaf"], ["Learn", "/learn"], ["Similar verses", "/mushtabihat"]];
const FIGURES: [string, string][] = [["114", "surahs"], ["6,236", "ayahs"], ["604", "pages of the mushaf"], [`${RECITERS.length}`, "voices to hear"]];
const STARTS: { icon: QalamName; name: string; note: string; href: string }[] = [
  { icon: "ornament", name: "Al-Fatihah", note: "Seven ayahs, said in every prayer", href: surahHref(1) },
  { icon: "star", name: "Juz 30", note: "Short surahs, a good place to start memorising", href: "/juz/30" },
  { icon: "mushaf", name: "The mushaf", note: "604 pages of fifteen lines", href: "/mushaf" },
  { icon: "cards", name: "The words", note: "Flash cards and quizzes", href: "/learn" },
];
const ANSWERS: [string, string][] = [
  ["Does it cost anything?", "No. Every surah, translation and recitation here is free to use."],
  ["Do I need an account?", "Not to read, listen, search or bookmark. You can sign in under Learn and Similar verses if you want your progress there kept on more than one device."],
  ["Whose translations are these?", `The English is by ${EDITIONS.en.by} and the Malayalam by ${EDITIONS.ml.by}. A translation carries meanings of the Quran, not the Quran itself.`],
  ["What do you keep about me?", "Your bookmarks, settings and the place you reached stay in your own browser. They leave it only if you sign in to save your progress."],
];
const FOOT: [string, [string, string][]][] = [
  ["Read", [["All surahs", HOME], ["The mushaf", "/mushaf"], ["Juz 30", "/juz/30"], ["Search", "/search"]]],
  ["Learn", [["Words", "/learn"], ["Similar verses", "/mushtabihat"], ["Bookmarks", "/bookmarks"]]],
  ["Often read", [["Al-Kahf", surahHref(18)], ["Ya-Sin", surahHref(36)], ["Al-Mulk", surahHref(67)], ["Ar-Rahman", surahHref(55)]]],
];

interface Verse { key: string; arabic: string; en: string; ml: string }
interface Props {
  words: { arabic: string; ml: string | null }[];
  ayah: Verse;
  first: Verse;
  signs: (Verse & { image: string })[];
  pair: { surah: number; ayah: number; words: { text: string; only: boolean }[] }[];
  /** How many similar pairs there are. */
  pairs: number;
}

/** The first page: down through a range at dawn, past what the site does, and out under the same range. */
export default function Landing({ words, ayah, first, signs, pair, pairs }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [full, setFull] = useMotion();
  useTracks(root, full);
  const last = useLastRead();

  useEffect(() => {
    ambient.asked = full;
    return () => {
      ambient.asked = false;
    };
  }, [full]);

  return (
    <div ref={root} id="top" className="landing" data-motion={full ? "full" : "calm"} style={auraStyle("clay")}>
      <header className="landing-bar glass">
        <a href="#top" className="wordmark">
          <span className="mark"><Qalam name="ornament" size={23} nuqta="var(--glow)" /></span>
          <span>Quran <small>Easy Malayalam</small></span>
        </a>
        <nav aria-label="Site" className="landing-places">
          {PLACES.map(([name, href]) => <Link key={href} href={href}>{name}</Link>)}
        </nav>
        <button type="button" className="chip landing-motion" aria-pressed={full} onClick={() => setFull(!full)} title="How much this page moves as you scroll">
          <Qalam name="layers" size={18} nuqta="var(--mid)" /> <span>Motion {full ? "on" : "off"}</span>
        </button>
        <Link href={HOME} className="landing-open">Open the Quran</Link>
      </header>

      <main>
        <section className="hero" data-track="pin">
          <div className="hero-view">
            <Sky />
            <Range at={0} />
            <h1>The Quran, <span>to read and to keep.</span></h1>
            <Range at={1} />
            <Range at={2} />
            <Range at={3} />
            <Range at={4} />
            <Palms />
            <div className="hero-copy">
              <p>Read every surah with its meaning, hear it recited, and learn it by heart.</p>
              <div className="acts">
                <Go href={last ? inSurahHref(last) : surahHref(1)}>{last ? `Continue at ${SURAHS[+last.split(":")[0] - 1].name}` : "Start reading"}</Go>
                <Link href="/mushaf" className="ghost">Open the mushaf</Link>
              </div>
            </div>
          </div>
        </section>

        <section className="whole" data-track="pass">
          <div className="whole-words">
            <h2>Every surah, in one light.</h2>
            <p>A ray for each surah, as long as its ayahs. Point at one to meet it.</p>
            <p className="ring-key"><i /> Revealed in Makkah <i data-madinan /> Revealed in Madinah</p>
          </div>
          <Ring full={full} />
          <dl>
            {FIGURES.map(([figure, of]) => <div key={of}><dt>{of}</dt><dd><DotNumber text={figure} height={46} /></dd></div>)}
          </dl>
        </section>

        <section className="opening" data-track="pin" style={auraStyle("sky")}>
          <div className="opening-view">
            <div className="words-side">
              <h2>A mushaf that stays where you left it.</h2>
              <p>Fifteen lines to a page, ending where the lines of the Madinah mushaf end, so an ayah keeps its place on the page and in your memory. Press a tab to turn to its juz.</p>
              <div className="acts"><Go href="/mushaf">Open the mushaf</Go></div>
            </div>
            <div className="opening-figure">
              <div className="opening-light" />
              <div className="opening-book"><LivePage /></div>
              <div className="float float-meaning glass-card">
                <small>{first.key}</small>
                <p lang="ar" className="arabic">{first.arabic}</p>
                <p>{first.en}</p>
                <p lang="ml">{first.ml}</p>
              </div>
              <div className="float float-place glass-card"><Bead icon="bookmark" size={38} /><span><b>Your place is kept</b><small>On this device, with no account</small></span></div>
              <div className="float float-voice glass-card"><Bead icon="sound" size={38} /><span><b>{RECITERS[1].name}</b><small>One of {RECITERS.length} voices</small></span></div>
            </div>
          </div>
        </section>

        <section className="signs" data-track="pin" style={auraStyle("orchid")}>
          <div className="signs-view">
            <div className="signs-track">
              <div className="signs-words">
                <h2>It points to the world around you.</h2>
                <p>Mountains, two seas, the stars, the moon, the date palm. Five ayahs about what you can go out and see.</p>
              </div>
              {signs.map((s, i) => (
                <Link key={s.key} href={surahHref(...(s.key.split(":").map(Number) as [number, number]))} prefetch={false} className="sign" style={{ "--i": i } as CSSProperties}>
                  <Picture name={s.image} sizes="(min-width: 1024px) 45vw, 80vw" />
                  <span className="sign-words">
                    <span lang="ar" className="arabic">{s.arabic}</span>
                    <span>{s.en}</span>
                    <small>{SURAHS[+s.key.split(":")[0] - 1].name} {s.key}</small>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <Pane picture="dunes-day" aura="clay" name="meaning">
          <div className="pane-words">
            <h2>Know what each word says.</h2>
            <p>Press a word for its meaning in Malayalam. Under it is the whole ayah, in English and in Malayalam.</p>
            <div className="acts"><Go href="/learn">Learn the words</Go></div>
          </div>
          <Words words={words} ayah={ayah} />
        </Pane>

        <Pane picture="lake" aura="orchid" name="similar">
          <div className="pane-words">
            <h2>Two ayahs, one word apart.</h2>
            <p>Close enough to lead you from one into the other. There are {pairs} pairs like these to practise.</p>
            <div className="acts"><Go href="/mushtabihat">Practise similar verses</Go></div>
          </div>
          <div className="twins">
            {pair.map((p) => (
              <Link key={p.surah} href={surahHref(p.surah, p.ayah)} prefetch={false} className="glass-card">
                <span className="flex items-baseline justify-between gap-3">
                  <b>{SURAHS[p.surah - 1].name}</b>
                  <small className="tabular-nums">{p.surah}:{p.ayah}</small>
                </span>
                <span lang="ar" className="arabic">
                  {p.words.map((w, i) => <span key={i}>{w.only ? <mark>{w.text}</mark> : w.text} </span>)}
                </span>
              </Link>
            ))}
          </div>
        </Pane>

        <Pane picture="dunes-night" aura="sky" name="listen" under={<Horizon full={full} />}>
          <Recite />
          <div className="pane-words">
            <h2>Hear it until it stays.</h2>
            <p>Choose a voice and press play. Repeat an ayah as often as you need, slow it down, or let the surah go on.</p>
            <Voices />
          </div>
        </Pane>

        <section className="answers" style={auraStyle("clay")}>
          <h2>Good to know</h2>
          <div>
            {ANSWERS.map(([q, a]) => (
              <details key={q}><summary>{q}<Qalam name="chevronDown" size={20} nuqta="var(--mid)" /></summary><p>{a}</p></details>
            ))}
          </div>
        </section>

        <section className="ending" data-track="pass">
          <Sky />
          <Range at={0} />
          <Range at={1} />
          <Range at={2} />
          <Range at={3} />
          <div className="ending-words">
            <h2>Where will you begin?</h2>
            <ul>
              {STARTS.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} className="glass-card springy">
                    <Bead icon={s.icon} size={46} />
                    <b>{s.name}</b>
                    <small>{s.note}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <Range at={4} />
          <Palms />
        </section>
      </main>

      <footer className="landing-foot">
        <div>
          <p className="foot-name">{SITE_NAME}</p>
          <p>The Quran in Arabic, English and Malayalam.</p>
          <Link href="/about" prefetch={false}>About and sources</Link>
        </div>
        {FOOT.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <b>{title}</b>
            {links.map(([name, href]) => <Link key={name} href={href} prefetch={false}>{name}</Link>)}
          </nav>
        ))}
      </footer>
    </div>
  );
}

function Go({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="lit-btn springy"><span>{children}</span><Bead icon="arrowRight" /></Link>;
}

function Picture({ name, sizes = "100vw", className = "" }: { name: string; sizes?: string; className?: string }) {
  return <Image src={`/landing/${name}.webp`} alt="" fill sizes={sizes} className={`picture ${className}`} draggable={false} />;
}

/** By day and by night. The one that the theme hides is never loaded. */
const Both = ({ name, sizes }: { name: string; sizes?: string }) => (
  <>
    <Picture name={`day-${name}`} sizes={sizes} className="by-day" />
    <Picture name={`night-${name}`} sizes={sizes} className="by-night" />
  </>
);

/** One range of the mountains, from the farthest to the one underfoot. */
const Range = ({ at }: { at: number }) => <div aria-hidden className={`range range-${at}`}><Both name={`${at}`} sizes="(max-aspect-ratio: 1/1) 180vh, 110vw" /></div>;

const Sky = () => (
  <div aria-hidden className="heaven">
    <Picture name="night-sky" className="by-night" />
    <span className="heaven-sun" />
  </div>
);

const Palms = () => (
  <>
    <div aria-hidden className="palms palms-l" />
    <div aria-hidden className="palms palms-r" />
  </>
);

/** A window on a landscape, which opens to the edges of the screen as it comes up. */
function Pane({ picture, aura, name, under, children }: { picture: string; aura: AuraName; name: string; under?: ReactNode; children: ReactNode }) {
  return (
    <section className={`pane pane-${name}`} data-track="pass" style={auraStyle(aura)}>
      <div className="pane-window">
        <div className="pane-far"><Picture name={picture} />{under}</div>
      </div>
      <div className="pane-near">{children}</div>
    </section>
  );
}

function Words({ words, ayah }: Pick<Props, "words" | "ayah">) {
  const [at, setAt] = useState(words.length - 1);
  return (
    <div className="words-card">
      <p lang="ar" dir="rtl" className="arabic">
        {words.map((w, i) => (
          <button key={i} type="button" aria-pressed={i === at} onClick={() => setAt(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setAt(i)}>{w.arabic}</button>
        ))}
      </p>
      <p key={at} lang="ml" className="words-meaning" aria-live="polite">{words[at]?.ml}</p>
      <hr />
      <p>{ayah.en}</p>
      <p lang="ml">{ayah.ml}</p>
    </div>
  );
}

/** The voices there are, and which is heard. */
function Voices() {
  const { reciter, setReciter } = usePlayer();
  return (
    <div role="group" aria-label="Reciter" className="voices">
      {RECITERS.map((r) => (
        <button key={r.id} type="button" aria-pressed={r.id === reciter.id} onClick={() => setReciter(r.id)}>{r.name}</button>
      ))}
    </div>
  );
}

/** The moon over the dunes, which plays. */
function Recite() {
  const { current, playing, toggle, playSurah } = usePlayer();
  const surah = SURAHS[current ? +current.split(":")[0] - 1 : 0];
  return (
    <button type="button" className="moon" aria-label={playing ? "Pause" : `Play ${surah.name}`} onClick={() => (current ? toggle(current) : playSurah(1))}>
      <Qalam name={playing ? "pause" : "play"} size={54} nuqta="var(--mid)" />
      <b>{surah.name}</b>
      <small className="tabular-nums">{current ? `Ayah ${current.split(":")[1]} of ${surah.ayahs}` : `${surah.ayahs} ayahs`}</small>
    </button>
  );
}
