"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { Bead } from "@/components/glass/kit";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { usePlayer } from "@/components/site/Player";
import { auraStyle, type AuraName } from "@/lib/aura";
import { ambient } from "@/lib/light";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { HOME, SITE_NAME } from "@/lib/site";
import { juzOfPage } from "@/lib/pages";
import { SURAHS } from "@/lib/surahs";
import { EDITIONS } from "@/lib/translations";
import { RECITERS } from "@/lib/types";
import Horizon from "./Horizon";
import Letters from "./Letters";
import LivePage from "./LivePage";
import { useMotion, useTracks } from "./motion";
import Ring from "./Ring";
import { arches, type Alike, type Arches } from "./solid/arches";
import { besideQuestions, overMountains, overTheEnd } from "./solid/astrolabe";
import { leaves, type Leaves } from "./solid/leaves";
import { moon, type Moon, phase, prepare } from "./solid/moon";
import Stage from "./solid/Stage";

const PLACES: [string, string][] = [["Read", HOME], ["Mushaf", "/mushaf"], ["Learn", "/learn"], ["Similar verses", "/mushtabihat"], ["The journey", "/journey"]];
const FIGURES: [string, string][] = [["114", "surahs"], ["6,236", "ayahs"], ["604", "pages of the mushaf"], [`${RECITERS.length}`, "voices to hear"]];
const STARTS: { icon: QalamName; name: string; note: string; href: string; picture: ReactNode }[] = [
  { icon: "ornament", name: "Al-Fatihah", note: "Seven ayahs, said in every prayer", href: surahHref(1), picture: <Leaf juz={1} /> },
  { icon: "star", name: "Juz 30", note: "Short surahs, a good place to start memorising", href: "/juz/30", picture: <Leaf juz={30} /> },
  { icon: "mushaf", name: "The mushaf", note: "604 pages of fifteen lines", href: "/mushaf", picture: <><Leaf juz={15} /><Leaf juz={29} /><Leaf juz={18} /></> },
  { icon: "cards", name: "The words", note: "Flash cards and quizzes", href: "/learn", picture: <><i /><i /><i lang="ar" className="arabic">يُسْر</i></> },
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
  pair: { surah: number; ayah: number; place: number; words: { text: string; only: boolean }[] }[];
  /** Where the ayahs of every similar pair stand. */
  pairs: Alike[];
}

/** The first page: down through a range at dawn, past what the site does, and out under the same range. */
export default function Landing({ words, ayah, first, signs, pair, pairs }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [full, setFull] = useMotion();
  useTracks(root, full);
  const last = useLastRead();
  const open = useRef<Leaves>({ juz: 30, at: 30 });
  const joined = useRef<Arches>({ pairs, shown: [pair[0].place, pair[1].place] });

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
            <Stage scene={overMountains} full={full} className="astrolabe" />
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

        <section className="whole" data-track="pin">
          <div className="whole-view">
          <Ring full={full} />
          <div className="whole-words">
            <h2>Every surah, in one light.</h2>
            <p>A blade of glass for each surah, as long as its ayahs. Around them, a grain of light for every page and a star for every juz. Point at a blade to meet it.</p>
            <p className="ring-key"><i /> Revealed in Makkah <i data-madinan /> Revealed in Madinah</p>
          </div>
          <dl>
            {FIGURES.map(([figure, of]) => <div key={of}><dt>{of}</dt><dd><DotNumber text={figure} height={46} /></dd></div>)}
          </dl>
          </div>
        </section>

        <section className="opening" data-track="pin" style={auraStyle("sky")}>
          <div className="opening-view">
            <Stage scene={leaves} state={open} full={full} className="behind" />
            <div className="words-side">
              <h2>A mushaf that stays where you left it.</h2>
              <p>Fifteen lines to a page, ending where the lines of the Madinah mushaf end, so an ayah keeps its place on the page and in your memory. Press a tab, and the thirty juzs wind round to it.</p>
              <div className="acts"><Go href="/mushaf">Open the mushaf</Go></div>
            </div>
            <div className="opening-figure">
              <div className="opening-light" />
              <div className="opening-book"><LivePage onPage={(n) => void (open.current.juz = juzOfPage(n))} /></div>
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
            <div aria-hidden className="signs-air">
              {signs.map((s, i) => <span key={s.key} style={{ "--i": i } as CSSProperties}><Picture name={s.image} sizes="64px" /></span>)}
            </div>
            <div className="signs-track">
              <div className="signs-words">
                <h2>It points to the world around you.</h2>
                <p>Mountains, two seas, the stars, the moon, the date palm. Five ayahs about what you can go out and see.</p>
              </div>
              {signs.map((s, i) => (
                <Link key={s.key} href={surahHref(...(s.key.split(":").map(Number) as [number, number]))} prefetch={false} className={`sign sign-${s.image}`} style={{ "--i": i } as CSSProperties}>
                  <span className="sign-window"><Picture name={s.image} sizes="(min-width: 1024px) 45vw, 80vw" /></span>
                  <SignOut image={s.image} full={full} />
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
          <Letters words={words} ayah={ayah} full={full} />
        </Pane>

        <Pane picture="lake" aura="orchid" name="similar" under={<Stage scene={arches} state={joined} full={full} className="arches" />}>
          <div className="pane-words">
            <h2>Two ayahs, one word apart.</h2>
            <p>Close enough to lead you from one into the other. Each arch over the water joins two ayahs like these, {pairs.length} pairs from one end of the Quran to the other.</p>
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
          <Recite full={full} />
          <div className="pane-words">
            <h2>Hear it until it stays.</h2>
            <p>Choose a voice and press play. Repeat an ayah as often as you need, slow it down, or let the surah go on. The moon is lit as it is tonight.</p>
            <Voices />
          </div>
        </Pane>

        <section className="answers" data-track="pass" style={auraStyle("clay")}>
          <div aria-hidden className="lattice" />
          <div className="answers-head">
            <h2>Good to know</h2>
            <Stage scene={besideQuestions} full={full} />
          </div>
          <div>
            {ANSWERS.map(([q, a]) => (
              <details key={q}><summary>{q}<Qalam name="chevronDown" size={20} nuqta="var(--mid)" /></summary><p>{a}</p></details>
            ))}
          </div>
        </section>

        <section className="ending" data-track="pass">
          <Sky />
          <Range at={0} />
          <Stage scene={overTheEnd} full={full} className="astrolabe" />
          <Range at={1} />
          <Range at={2} />
          <Range at={3} />
          <div className="ending-words">
            <h2>Where will you begin?</h2>
            <ul>
              {STARTS.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} className="glass-card springy">
                    <span aria-hidden className="start-picture">{s.picture}</span>
                    <span className="start-words"><Bead icon={s.icon} size={46} /><span><b>{s.name}</b><small>{s.note}</small></span></span>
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
          <Link href="/journey" prefetch={false}>Take the journey</Link>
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
function Recite({ full }: { full: boolean }) {
  const { current, playing, toggle, playSurah } = usePlayer();
  const state = useRef<Moon>({ phase: 0.5, playing: false, beat: 0 });
  useEffect(() => {
    state.current.phase = phase();
    return prepare();
  }, []);
  useEffect(() => {
    state.current.playing = playing;
  }, [playing]);
  const surah = SURAHS[current ? +current.split(":")[0] - 1 : 0];
  return (
    <button type="button" className="moon" aria-label={playing ? "Pause" : `Play ${surah.name}`} onClick={() => (current ? toggle(current) : playSurah(1))}>
      <Stage scene={moon} state={state} full={full} sharp={2} />
      <span className="moon-play"><Qalam name={playing ? "pause" : "play"} size={40} nuqta="var(--mid)" /></span>
      <span className="moon-says glass-card"><b>{surah.name}</b> <small className="tabular-nums">{current ? `Ayah ${current.split(":")[1]} of ${surah.ayahs}` : `${surah.ayahs} ayahs`}</small></span>
    </button>
  );
}

/** What comes out of a picture towards you. */
function SignOut({ image, full }: { image: string; full: boolean }) {
  // An old date stalk: the last of the moon before it is new.
  const old = useRef<Moon>({ phase: 0.855, playing: false, beat: 0 });
  if (image === "moon-stations") return <Stage scene={moon} state={old} full={full} className="out out-moon" sharp={2} />;
  if (image === "stars") return <span aria-hidden className="out out-stars">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span>;
  if (image === "seas") return <span aria-hidden className="out out-seas"><Picture name="seas" sizes="(min-width: 1024px) 45vw, 80vw" /></span>;
  return <span aria-hidden className={`out out-${image}`} />;
}

/** The first page of a juz, from the picture of all thirty. */
function Leaf({ juz }: { juz: number }) {
  return <i className="leaf" style={{ "--cx": (juz - 1) % 6, "--cy": Math.floor((juz - 1) / 6) } as CSSProperties} />;
}
