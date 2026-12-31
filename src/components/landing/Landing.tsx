"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import DotNumber from "@/components/glass/DotNumber";
import Qalam from "@/components/glass/Qalam";
import Journey from "@/components/journey/Journey";
import Logo from "@/components/site/Logo";
import { usePlaces } from "@/components/site/SiteNav";
import { auraStyle } from "@/lib/aura";
import { ambient } from "@/lib/light";
import { surahHref } from "@/lib/search";
import { HOME } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";
import { EDITIONS } from "@/lib/translations";
import Front from "./Front";
import Letters from "./Letters";
import { useMotion, useTracks } from "./motion";
import Parts from "./Parts";
import { Go } from "./Say";
import Voices from "./Voices";

const FIGURES = [["114", "surahs"], ["6,236", "ayahs"], ["604", "pages"], ["10", "recitations"]];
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
  easy: Verse;
  pair: { surah: number; ayah: number; words: { text: string; only: boolean }[] }[];
  /** How many pairs of ayahs are easily mixed up. */
  pairs: number;
  cover: string;
  opening: { name: string; ayahs: string[] }[];
}

/** The first page: the film, and then one palace garden from dawn to night, with a part of the site in each hour of it. */
export default function Landing({ words, ayah, easy, pair, pairs, cover, opening }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [full, setFull] = useMotion();
  const [film, setFilm] = useState<"on" | "parting" | "off">("on");
  useTracks(root, full);
  // All but the bookmarks, which a newcomer has none of.
  const places = usePlaces().slice(0, 4);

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
            {places.map((p) => <Link key={p.href} href={p.href}>{p.label}</Link>)}
          </nav>
          <span className="landing-side">
            <Link href={HOME} className="landing-open" aria-label="Open the Quran">Open<span>&nbsp;the Quran</span></Link>
          </span>
        </header>

        <main>
          <Front full={full} shown={film !== "on"} cover={cover} opening={opening} />

          <Parts full={full} shown={film !== "on"} />

          <Voices full={full} shown={film !== "on"} />

          <Scene name="orange">
            <div className="orange-words">
              <h2>Know what each word says.</h2>
              <p>The meaning of every word in Malayalam, and of every ayah in English and Malayalam.</p>
            </div>
            <Letters words={words} ayah={ayah} full={full} />
            <Go href="/learn">Learn the words</Go>
          </Scene>

          <Twins pair={pair} pairs={pairs} />

          <section className="night" data-track>
            <div className="night-far" aria-hidden><Picture name="court-night" /></div>
            <div className="night-in">
              <div className="night-end">
                <h2>Where will <br />you begin?</h2>
                <p>Free to use, and no account needed to read or listen.</p>
                <Go href={HOME}>Open the Quran</Go>
                <dl>{FIGURES.map(([n, name]) => <div key={name}><dt>{name}</dt><dd><DotNumber text={n} height={34} /></dd></div>)}</dl>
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
                  <button type="button" aria-pressed={full} onClick={() => setFull(!full)}>Motion is {full ? "on" : "off"}</button>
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

function Picture({ name, sizes = "(max-aspect-ratio: 16/9) 178vh, 100vw", className = "" }: { name: string; sizes?: string; className?: string }) {
  return <Image src={`/landing/${name}.webp`} alt="" fill sizes={sizes} className={`picture ${className}`} draggable={false} />;
}

/** A place that holds the window while you are in it, and that the next one then comes up over. */
function Scene({ name, children }: { name: string; children: ReactNode }) {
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
        </div>
        <div className="scene-near">{children}</div>
      </div>
    </section>
  );
}

/** Two doors that are nearly the same, with an ayah at each that are too. What sets them apart is lit after a while. */
function Twins({ pair, pairs }: Pick<Props, "pair" | "pairs">) {
  const place = useRef<HTMLDivElement>(null);
  const [told, setTold] = useState(false);
  useEffect(() => {
    let wait = 0;
    const seen = new IntersectionObserver(([e]) => {
      clearTimeout(wait);
      if (e.isIntersecting) wait = window.setTimeout(() => setTold(true), 1500);
      else setTold(false);
    }, { threshold: 0.6 });
    seen.observe(place.current!);
    return () => {
      seen.disconnect();
      clearTimeout(wait);
    };
  }, []);
  return (
    <Scene name="doors">
      <div className="doors-words">
        <h2>Two ayahs, one word apart.</h2>
        <p>{pairs} pairs that are easily mixed up, side by side, until you can tell them apart.</p>
        <Go href="/mushtabihat">Practise similar verses</Go>
      </div>
      <div ref={place} className="twins" data-told={told || undefined}>
        {pair.map((p, i) => (
          <div key={p.surah} className="glass-card" style={auraStyle(i ? "sage" : "clay")}>
            <span className="twins-head"><b>{SURAHS[p.surah - 1].name}</b> <small className="tabular-nums">{p.surah}:{p.ayah}</small></span>
            <span lang="ar" className="arabic">{p.words.map((w, k) => <span key={k}>{w.only ? <mark>{w.text}</mark> : w.text} </span>)}</span>
          </div>
        ))}
      </div>
    </Scene>
  );
}
