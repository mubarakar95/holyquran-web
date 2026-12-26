"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Bead } from "@/components/glass/kit";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import Journey from "@/components/journey/Journey";
import { Pair } from "@/components/journey/Words";
import ContinueReading from "@/components/site/ContinueReading";
import HomeFigures from "@/components/site/HomeFigures";
import Listen from "@/components/site/Listen";
import Logo from "@/components/site/Logo";
import { usePlayer } from "@/components/site/Player";
import SearchBox from "@/components/site/SearchBox";
import { auraStyle, type AuraName } from "@/lib/aura";
import { ambient } from "@/lib/light";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { HOME } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";
import { EDITIONS } from "@/lib/translations";
import { RECITERS } from "@/lib/types";
import Letters from "./Letters";
import LivePage from "./LivePage";
import { useMotion, useTracks } from "./motion";

const PLACES: [string, string][] = [["Read", HOME], ["Mushaf", "/mushaf"], ["Learn", "/learn"], ["Similar verses", "/mushtabihat"]];
const STARTS: { icon: QalamName; aura: AuraName; name: string; note: string; href: string }[] = [
  { icon: "star", aura: "clay", name: "Juz 30", note: "Short surahs, a good place to start memorising", href: "/juz/30" },
  { icon: "mushaf", aura: "sage", name: "The mushaf", note: "604 pages of fifteen lines", href: "/mushaf" },
  { icon: "cards", aura: "orchid", name: "The words", note: "Flash cards and quizzes", href: "/learn" },
  { icon: "ornament", aura: "sky", name: "Similar verses", note: "Told apart, one pair at a time", href: "/mushtabihat" },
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
/** That the film has been seen in this tab. page.tsx reads it before anything is drawn. */
const SEEN = "film-seen";

interface Verse { key: string; arabic: string; en: string; ml: string }
interface Props {
  words: { arabic: string; ml: string | null }[];
  ayah: Verse;
  first: Verse;
  easy: Verse;
  pair: { surah: number; ayah: number; words: { text: string; only: boolean }[] }[];
  /** How many pairs of ayahs are easily mixed up. */
  pairs: number;
  cover: string;
  opening: { name: string; ayahs: string[] }[];
}

/** The first page: the film, and then one palace garden from dawn to night, with a part of the site in each hour of it. */
export default function Landing({ words, ayah, first, easy, pair, pairs, cover, opening }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [full, setFull] = useMotion();
  const [film, setFilm] = useState<"on" | "parting" | "off">("on");
  useTracks(root, full);
  const last = useLastRead();

  useEffect(() => {
    // The film leaves this as it was when it goes, so it is asked for again then.
    ambient.asked = full;
    return () => {
      ambient.asked = false;
    };
  }, [full, film]);

  const onPage = useCallback((gone: boolean) => {
    setFilm(gone ? "off" : "parting");
    if (!gone) return;
    try {
      sessionStorage.setItem(SEEN, "1");
    } catch {}
    document.documentElement.dataset.film = "off";
    // A wheel that is still running from the film does not run on down the page.
    let quiet = 0;
    const stop = (e: WheelEvent) => {
      e.preventDefault();
      clearTimeout(quiet);
      quiet = window.setTimeout(free, 180);
    };
    const free = () => {
      window.removeEventListener("wheel", stop);
      clearTimeout(quiet);
      clearTimeout(end);
    };
    const end = window.setTimeout(free, 1400);
    quiet = window.setTimeout(free, 180);
    window.addEventListener("wheel", stop, { passive: false });
  }, []);
  // One who has seen it in this tab comes straight to the page.
  useEffect(() => {
    if (document.documentElement.dataset.film === "off") setFilm("off"); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  const again = () => {
    window.scrollTo(0, 0);
    delete document.documentElement.dataset.film;
    setFilm("on");
  };

  return (
    <>
      {film !== "off" && <div className="film-over"><Journey pairs={pairs} cover={cover} easy={easy} opening={opening} onPage={onPage} /></div>}
      <div ref={root} id="top" className="landing" inert={film === "on"} data-shown={film !== "on" || undefined} data-motion={full ? "full" : "calm"} style={auraStyle("clay")}>
        <header className="landing-bar glass">
          <a href="#top" className="wordmark"><Logo /></a>
          <nav aria-label="Site" className="landing-places">
            {PLACES.map(([name, href]) => <Link key={href} href={href}>{name}</Link>)}
          </nav>
          <span className="landing-side">
            <button type="button" className="chip landing-motion" aria-pressed={full} onClick={() => setFull(!full)} title="How much this page moves as you scroll">
              <Qalam name="layers" size={18} nuqta="var(--mid)" /> <span>Motion {full ? "on" : "off"}</span>
            </button>
            <Link href={HOME} className="landing-open" aria-label="Open the Quran">Open<span>&nbsp;the Quran</span></Link>
          </span>
        </header>

        <main>
          <Scene name="court">
            <div className="court-words"><Pair as="h1" first="The Quran," then="made easy." /></div>
            <div className="court-desk glass">
              <Easy ayah={easy} />
              <div className="court-go">
                <SearchBox large />
                <Link href={last ? inSurahHref(last) : surahHref(1)} className="lit-btn springy"><span>{last ? `Continue at ${SURAHS[+last.split(":")[0] - 1].name}` : "Start reading"}</span><Bead icon="arrowRight" /></Link>
              </div>
              <HomeFigures pairs={pairs} plain />
            </div>
          </Scene>

          <Scene name="garden" over={<span aria-hidden className="arch"><Picture name="arch" sizes="(max-aspect-ratio: 1/1) 220vw, 100vw" /></span>}>
            <div className="garden-words glass-card">
              <Pair first="A page that" then="stays put." />
              <p>Fifteen lines, ending where the lines of the Madinah mushaf end, so an ayah keeps its place on the page and in your memory. Turn it here, or press an ayah.</p>
              <Go href="/mushaf">Open the mushaf</Go>
            </div>
            <div className="garden-page"><LivePage /></div>
            <div className="garden-side">
              <Link className="garden-first glass-card" href={surahHref(112)}>
                <span lang="ar" className="arabic">{first.arabic}</span>
                <span className="says">{first.en}</span>
                <span lang="ml">{first.ml}</span>
                <small>{SURAHS[111].name} {first.key}</small>
              </Link>
              <p className="garden-kept glass-card"><Bead icon="bookmark" size={42} /><span><b>Your place is kept</b><small>On this device, with no account</small></span></p>
            </div>
          </Scene>

          <Scene name="pool" under={<Ripples />}>
            <Spring />
            <div className="pool-words">
              <Pair first="Hear it until" then="it stays." />
              <p>Choose a voice and press the water. Repeat an ayah as often as you need, slow it down, or let the surah go on.</p>
              <Voices />
              <Listen className="pool-listen" />
            </div>
          </Scene>

          <Scene name="orange">
            <div className="orange-words">
              <Pair first="Know what" then="each word says." />
              <p>Press a word for its meaning in Malayalam. Under it is the whole ayah, in English and in Malayalam.</p>
            </div>
            <Letters words={words} ayah={ayah} full={full} />
            <Go href="/learn">Learn the words</Go>
          </Scene>

          <Twins pair={pair} pairs={pairs} />

          <section className="night" data-track>
            <div className="night-far" aria-hidden><Picture name="court-night" /></div>
            <div className="night-in">
              <Pair first="Where will you" then="begin?" />
              <div className="night-bento">
                <ContinueReading className="night-go" />
                {STARTS.map((s) => (
                  <Link key={s.href} href={s.href} className="night-start" style={auraStyle(s.aura)}>
                    <Bead icon={s.icon} size={50} />
                    <span><b>{s.name}</b><small>{s.note}</small></span>
                  </Link>
                ))}
              </div>
              <div className="night-know">
                <h2>Good to know</h2>
                <div>
                  {ANSWERS.map(([q, a]) => (
                    <details key={q}><summary>{q}<Qalam name="chevronDown" size={20} nuqta="var(--glow)" /></summary><p>{a}</p></details>
                  ))}
                </div>
              </div>
              <footer className="landing-foot">
                <div>
                  <Logo className="foot-name" />
                  <p>The Quran in Arabic, English and Malayalam.</p>
                  <button type="button" onClick={again}>Watch the film again</button>
                  <Link href="/journey#city" prefetch={false}>See the city</Link>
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
          </section>
        </main>
      </div>
    </>
  );
}

function Go({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="lit-btn springy"><span>{children}</span><Bead icon="arrowRight" /></Link>;
}

function Picture({ name, sizes = "(max-aspect-ratio: 16/9) 178vh, 100vw", className = "" }: { name: string; sizes?: string; className?: string }) {
  return <Image src={`/landing/${name}.webp`} alt="" fill sizes={sizes} className={`picture ${className}`} draggable={false} />;
}

/** A place that holds the window while you are in it, and that the next one then comes up over. */
function Scene({ name, under, over, children }: { name: string; under?: ReactNode; over?: ReactNode; children: ReactNode }) {
  return (
    <section className={`scene scene-${name}`} data-track>
      <div className="scene-view">
        <div className="scene-far" aria-hidden>
          {name === "doors" ? <Picture name="doors" /> : (
            <>
              {/* By day and by night. The one that the theme hides is never loaded. */}
              <Picture name={`${name}-day`} className="by-day" />
              <Picture name={`${name}-night`} className="by-night" />
            </>
          )}
          {under}
        </div>
        <div className="scene-near">{children}</div>
        {over}
      </div>
    </section>
  );
}

/** The ayah that the name of the page is from, with the words of it that say so marked in both. */
function Easy({ ayah }: { ayah: Verse }) {
  const { current, playing, toggle } = usePlayer();
  const on = playing && current === ayah.key;
  const words = ayah.arabic.split(" ");
  const said = ayah.en.split(/(made the Qur.an easy)/);
  const name = `${SURAHS[+ayah.key.split(":")[0] - 1].name} ${ayah.key}`;
  return (
    <div className="easy">
      <p lang="ar" className="arabic">{words[0]} <em>{words.slice(1, 3).join(" ")}</em> {words.slice(3).join(" ")}</p>
      <button type="button" className="easy-play springy" aria-label={`${on ? "Pause" : "Hear"} ${name}`} title={on ? "Pause" : "Hear it"} onClick={() => toggle(ayah.key)}><Qalam name={on ? "pause" : "play"} size={26} nuqta="var(--lamp)" /></button>
      <p className="says">{said.map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part))} <small>{name}</small></p>
    </div>
  );
}

/** The voices there are, and which is heard. */
function Voices() {
  const { reciter, setReciter } = usePlayer();
  return (
    <div role="group" aria-label="Reciter" className="voices">
      {RECITERS.map((r) => <button key={r.id} type="button" className="chip" aria-pressed={r.id === reciter.id} onClick={() => setReciter(r.id)}>{r.name}</button>)}
    </div>
  );
}

/** The rings on the water, for as long as something is heard. */
function Ripples() {
  const { playing } = usePlayer();
  return <span className="ripples" data-on={playing || undefined}><i /><i /><i /><i /></span>;
}

/** The middle of the pool, which plays. */
function Spring() {
  const { current, playing, toggle, playSurah } = usePlayer();
  const surah = SURAHS[current ? +current.split(":")[0] - 1 : 0];
  return (
    <button type="button" className="spring" aria-label={playing ? "Pause" : `Play ${surah.name}`} onClick={() => (current ? toggle(current) : playSurah(1))}>
      <span className="spring-play glass"><Qalam name={playing ? "pause" : "play"} size={40} nuqta="var(--mid)" /></span>
      <span className="spring-says glass"><b>{surah.name}</b> <small className="tabular-nums">{current ? `Ayah ${current.split(":")[1]} of ${surah.ayahs}` : `${surah.ayahs} ayahs`}</small></span>
    </button>
  );
}

/** Two doors that are nearly the same, with an ayah at each that are too. */
function Twins({ pair, pairs }: Pick<Props, "pair" | "pairs">) {
  const [told, setTold] = useState(false);
  return (
    <Scene name="doors">
      <div className="doors-words">
        <Pair first="Two ayahs," then="one word apart." />
        <p>Close enough to lead you from one into the other. Can you find what sets them apart?</p>
        <span className="doors-acts">
          <button type="button" className="chip" aria-pressed={told} onClick={() => setTold(!told)}><Qalam name={told ? "check" : "search"} size={18} nuqta="var(--mid)" /> {told ? "There it is" : "Show the difference"}</button>
          <Go href="/mushtabihat">Practise all {pairs} pairs</Go>
        </span>
      </div>
      <div className="twins" data-told={told || undefined}>
        {pair.map((p, i) => (
          <Link key={p.surah} href={surahHref(p.surah, p.ayah)} prefetch={false} className="glass-card" style={auraStyle(i ? "sage" : "clay")}>
            <span className="twins-head"><b>{SURAHS[p.surah - 1].name}</b> <small className="tabular-nums">{p.surah}:{p.ayah}</small></span>
            <span lang="ar" className="arabic">{p.words.map((w, k) => <span key={k}>{w.only ? <mark>{w.text}</mark> : w.text} </span>)}</span>
          </Link>
        ))}
      </div>
    </Scene>
  );
}
