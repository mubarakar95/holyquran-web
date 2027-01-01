"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Qalam from "@/components/glass/Qalam";
import Journey from "@/components/journey/Journey";
import Logo from "@/components/site/Logo";
import { auraStyle } from "@/lib/aura";
import { ambient } from "@/lib/light";
import { surahHref } from "@/lib/search";
import { HOME } from "@/lib/site";
import { MANY } from "@/lib/languages";
import { EDITIONS } from "@/lib/translations";
import App from "./App";
import Bar from "./Bar";
import End from "./End";
import Front from "./Front";
import Hifz from "./Hifz";
import Listen from "./Listen";
import { useMotion, useTracks } from "./motion";
import Parts from "./Parts";
import { useHeard } from "./sound";
import Twins from "./Twins";
import Voices from "./Voices";
import Words, { type Terrace } from "./Words";

const ANSWERS: [string, string][] = [
  ["Does it cost anything?", "No. Every surah, translation and recitation here is free to use."],
  ["What does the .si stand for?", "For us, superintelligence, put to one good use: helping you learn the Quran. Today that is an AI that follows your recitation word by word, marks a slip in the words, the letters or the tajweed, and tells you what to recite again. It does not explain or interpret the Quran. For that, turn to people of knowledge."],
  ["Is my voice sent anywhere?", "No. The AI runs in your own browser, and what it hears never leaves your device. It can be wrong, so keep reciting to a teacher as well."],
  ["Do I need an account?", "Not to read, listen, search or bookmark. You can sign in under Learn and Similar verses if you want your progress there kept on more than one device."],
  ["Whose translations are these?", `The English is by ${EDITIONS.en.by}. There are ${MANY} languages, and the name of each translator is under About and sources. A translation carries meanings of the Quran, not the Quran itself.`],
  ["What do you keep about me?", "Your bookmarks, settings and the place you reached stay in your own browser. They leave it only if you sign in to save your progress."],
];
const FOOT: [string, [string, string][]][] = [
  ["Read", [["All surahs", HOME], ["The mushaf", "/mushaf"], ["Juz 30", "/juz/30"], ["Search", "/search"]]],
  ["Learn", [["Words", "/learn"], ["Similar verses", "/mushtabihat"], ["Bookmarks", "/bookmarks"]]],
  ["Often read", [["Al-Kahf", surahHref(18)], ["Ya-Sin", surahHref(36)], ["Al-Mulk", surahHref(67)], ["Ar-Rahman", surahHref(55)]]],
];
/** What is recited where the AI listens. */
const LISTENED = ["96:1", "96:2"];
/** That the film has been seen in this tab. page.tsx reads it before anything is drawn. */
const SEEN = "film-seen";

interface Verse { key: string; arabic: string; en: string; ml: string }
interface Props {
  /** The ayahs that go round the Earth, word by word. */
  terrace: Terrace;
  easy: Verse;
  pair: { surah: number; ayah: number; words: { text: string; only: boolean }[] }[];
  /** How many pairs of ayahs are easily mixed up. */
  pairs: number;
  cover: string;
  /** The ayahs that are recited or shown on the way, by their number. */
  heard: Record<string, { arabic: string; en: string }>;
  /** What is said from memory on one of the cards. */
  said: string[];
  opening: { name: string; ayahs: string[] }[];
}

/** The first page: the film, and then one palace garden from dawn to night, with a part of the site in each hour of it. */
export default function Landing({ terrace, easy, pair, pairs, cover, heard, said, opening }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [full, setFull] = useMotion();
  const [film, setFilm] = useState<"on" | "near" | "parting" | "off">("on");
  /** Whether what is under the film can be seen yet. */
  const seen = film === "parting" || film === "off";
  const ready = useRef(false);
  const met = useRef(false);
  const onReady = useCallback(() => void (ready.current = true), []);
  useTracks(root, full);
  const at = useHeard(root, seen);

  useEffect(() => {
    // The film leaves this as it was when it goes, so it is asked for again then.
    ambient.asked = full;
    return () => {
      ambient.asked = false;
    };
  }, [full, film]);

  const onPage = useCallback((step: "near" | "parting" | "off", whole = false) => {
    if (step === "parting") met.current = whole;
    setFilm(step);
    if (step !== "off") return;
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
    ready.current = met.current = false;
    window.scrollTo(0, 0);
    delete document.documentElement.dataset.film;
    setFilm("on");
  };

  return (
    <>
      {film !== "off" && <div className="film-over"><Journey pairs={pairs} cover={cover} easy={easy} opening={opening} onPage={onPage} ready={ready} /></div>}
      <div ref={root} id="top" className="landing" data-at={at} inert={!seen} data-shown={seen || undefined} data-motion={full ? "full" : "calm"} style={auraStyle("clay")}>
        <Bar at={at} />
        {/* The voice is seen as well as heard: a warm light at the edges, as loud as it is. */}
        <i aria-hidden data-hears className="voice-light" />

        <main>
          <Front full={full} shown={film !== "on"} asleep={!seen} met={met} onReady={onReady} />

          <Parts beside={heard["17:1"]} fatihah={opening[0].ayahs} full={full} shown={seen} />

          <Hifz said={said} word={{ arabic: terrace[0].words[1].arabic, means: "with" }} full={full} shown={seen} />

          <Voices ayahs={heard} full={full} shown={seen} />

          <Listen ayahs={LISTENED.map((key) => ({ key, arabic: heard[key].arabic }))} full={full} shown={seen} />

          <Words ayahs={terrace} full={full} shown={seen} />

          <Twins pair={pair} pairs={pairs} full={full} shown={seen} />

          <App full={full} shown={seen} />

          <End full={full} shown={seen}>
            <div className="night-in">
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
                  <p>The Quran in Arabic, with its meaning in {MANY} languages, and an AI that listens as you learn it by heart.</p>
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
          </End>
        </main>
      </div>
    </>
  );
}
