"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { LANGUAGES, MANY } from "@/lib/languages";
import { surahHref } from "@/lib/search";
import type { Globe } from "./palace/globe";
import { useNear, useScene } from "./palace/useScene";
import Say from "./Say";
import Petals from "./Petals";
import { sound, useSound } from "./sound";

/** The words of 94:5 in each language that Quran.com has their meanings in. Those in Malayalam are the site's own. */
const MEANINGS: Record<string, string[]> = {
  en: ["So indeed", "with", "the hardship", "(is) ease"],
  id: ["maka sesungguhnya", "beserta", "kesulitan", "kemudahan"],
  ur: ["پس یقیناً", "ساتھ", "تنگی کے", "آسانی ہے"],
  tr: ["muhakkak (vardır)", "beraber", "her güçlükle", "bir kolaylık"],
  bn: ["অতএব নিশ্চয়ই", "সাথে", "কষ্টের", "স্বস্তি (আছে)"],
  fa: ["پس همانا", "همراه", "دشواری", "آسانی،آسایش"],
  hi: ["पस यक़ीनन", "साथ", "तंगी के", "आसानी है"],
  ta: ["ஆகவே,நிச்சயமாக", "உடன்", "சிரமம்", "இலேசு"],
};
/** As they come round the Earth. */
const TONGUES = ["en", "id", "ur", "tr", "bn", "fa", "hi", "ta", "ml"];
const RTL = ["ur", "fa"];
const NAMES: Record<string, string> = { en: "English", ml: "മലയാളം", ...Object.fromEntries(LANGUAGES.map((l) => [l.code, l.name])) };
/** How long each word has. */
const STAYS = 2600;
/** How far along the recitation each word of the ayah begins. */
const SAID = [0, 0.32, 0.46, 0.72];

/** The open terrace. An ayah goes round the Earth, and what each of its words means floats over it in many languages. */
export default function Words({ words, full, shown }: { words: { arabic: string; ml: string | null }[]; full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const near = useNear(root);
  const [at, setAt] = useState(0);

  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement): Promise<Globe> => {
    const { globe } = await import("./palace/globe");
    const font = getComputedStyle(scene).fontFamily;
    return globe(view, {
      ayah: words.map((w, i) => ({ says: w.arabic, means: MEANINGS.en[i] })),
      family: getComputedStyle(scene.querySelector(".said .arabic")!).fontFamily,
      face: font,
      tongues: TONGUES.map((t) => ({ name: NAMES[t], says: t === "ml" ? words.map((w) => w.ml ?? "") : MEANINGS[t], rtl: RTL.includes(t), font })),
      loud: () => sound.level(),
    });
  }, [words]);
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
  const { reciting, key } = useSound();
  useEffect(() => {
    if (!reciting || key !== "94:5") return;
    const follow = setInterval(() => setAt(SAID.findLastIndex((from) => sound.far() >= from)), 80);
    return () => clearInterval(follow);
  }, [reciting, key]);
  useEffect(() => live.current?.say(at), [at, live, state]);

  return (
    <section ref={root} className="scene scene-words" data-place="terrace" data-track data-state={state}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/terrace/${t}.webp`} alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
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
              <li key={i} data-on={i === at || undefined}><span lang="ar" className="arabic">{w.arabic}</span><small dir="ltr">{MEANINGS.en[i]}</small></li>
            ))}
          </ol>
        </div>
        <span className="said-name">Ash-Sharh 94:5</span>
        <Say title={<>In your <br />own <br />language.</>} href={surahHref(94)} go="Read in your language" inert={!inside}>
          The Quran in {MANY} languages, with a meaning for every word in {Object.keys(MEANINGS).length + 1} of them.
        </Say>
      </div>
    </section>
  );
}
