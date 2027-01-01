"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { LANGUAGES, MANY } from "@/lib/languages";
import { surahHref } from "@/lib/search";
import type { Globe } from "./palace/globe";
import { useScene } from "./palace/useScene";
import Say from "./Say";
import Still from "./Still";
import Petals from "./Petals";
import meanings from "@/data/terrace-words.json";
import { nameOf } from "./Bar";
import { sound, useSound } from "./sound";

/** What each word means in each language that Quran.com has the meanings of words in. Those in Malayalam are the site's own. */
const MEANINGS: Record<string, Record<string, string[]>> = meanings;
/** As they come round the Earth. */
const TONGUES = ["en", "id", "ur", "tr", "bn", "fa", "hi", "ta", "ml"];
const RTL = ["ur", "fa"];
const NAMES: Record<string, string> = { en: "English", ml: "മലയാളം", ...Object.fromEntries(LANGUAGES.map((l) => [l.code, l.name])) };
/** How long each word has. */
const STAYS = 2600;
/** How far along the recitation each word of an ayah begins: as far as its letters go, and the last one is drawn out. */
const begins = (words: string[]) => {
  const long = words.map((w, i) => w.replace(/[^\u0621-\u064a\u0670\u0671\u06e5\u06e6]/g, "").length + [...w].filter((c) => "\u0651\u0653".includes(c)).length * 1.2 + (i === words.length - 1 ? 2 : 0.6));
  const all = long.reduce((a, b) => a + b, 0);
  let sum = 0;
  return long.map((n) => (sum += n) - n).map((n) => (n / all) * 0.96);
};
export type Terrace = { key: string; words: { arabic: string; ml: string }[] }[];

/** The open terrace. An ayah goes round the Earth, and what each of its words means floats over it in many languages. */
export default function Words({ ayahs, full, shown }: { ayahs: Terrace; full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  /** Which ayah goes round it, and which word of that is lit. */
  const [nth, setNth] = useState(0);
  const [at, setAt] = useState(0);
  const { reciting, key } = useSound();
  const { words } = ayahs[nth];
  const means = MEANINGS[ayahs[nth].key];
  // It goes on with the voice. When the page has gone elsewhere, it begins again.
  const told = Math.max(0, ayahs.findIndex((a) => a.key === key));
  if (told !== nth) {
    setNth(told);
    setAt(0);
  }

  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement): Promise<Globe> => {
    const { globe } = await import("./palace/globe");
    const font = getComputedStyle(scene).fontFamily;
    return globe(view, {
      ayahs: ayahs.map(({ key, words }) => ({
        words: words.map((w, i) => ({ says: w.arabic, means: MEANINGS[key].en[i] })),
        tongues: TONGUES.map((t) => (t === "ml" ? words.map((w) => w.ml) : MEANINGS[key][t])),
      })),
      family: getComputedStyle(scene.querySelector(".said .arabic")!).fontFamily,
      face: font,
      tongues: TONGUES.map((t) => ({ name: NAMES[t], rtl: RTL.includes(t), font })),
      loud: () => sound.level(),
    });
  }, [ayahs]);
  const { state, inside, live } = useScene({ scene: root, canvas, full, wanted: shown, make, half: 0.22 });

  useEffect(() => {
    let next = 0;
    const here = new IntersectionObserver(([e]) => {
      clearInterval(next);
      if (e.isIntersecting && full) next = window.setInterval(() => document.hidden || sound.now.reciting || setAt((n) => (n + 1) % words.length), STAYS);
    }, { rootMargin: "-30%" });
    here.observe(root.current!);
    return () => {
      here.disconnect();
      clearInterval(next);
    };
  }, [full, words]);
  // While it is recited, the word that is lit is the one that is said.
  useEffect(() => {
    if (!reciting || key !== ayahs[nth].key) return;
    const from = begins(words.map((w) => w.arabic));
    const follow = setInterval(() => setAt(Math.max(0, from.findLastIndex((f) => sound.far() >= f))), 80);
    return () => clearInterval(follow);
  }, [reciting, key, ayahs, nth, words]);
  useEffect(() => void live.current?.ayah(nth), [nth, live, state]);
  useEffect(() => live.current?.say(at), [at, nth, live, state]);

  return (
    <section ref={root} className="scene scene-words" data-place="terrace" data-track data-state={state}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        <Still of={{ day: "terrace/day", night: "terrace/night" }} />
        <div ref={canvas} aria-hidden className="front-live" />
        {full && <Petals />}
        <div className="words-first">
          <h2>Know what each word says.</h2>
        </div>
        {/* The ayah, word by word. It is drawn on the band round the Earth, and this is for where there is none. */}
        <div className="said" style={{ "--at": at, "--many": words.length } as CSSProperties}>
          <ol dir="rtl">
            <i aria-hidden />
            {words.map((w, i) => (
              <li key={i} data-on={i === at || undefined}><span lang="ar" className="arabic">{w.arabic}</span><small dir="ltr">{means.en[i]}</small></li>
            ))}
          </ol>
        </div>
        <span className="said-name">{nameOf(ayahs[nth].key)}</span>
        <Say title={<>In your <br />own <br />language.</>} href={surahHref(94)} go="Read in your language" inert={!inside}>
          The Quran in {MANY} languages, with a meaning for every word in {TONGUES.length} of them.
        </Say>
      </div>
    </section>
  );
}
