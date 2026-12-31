"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { LANGUAGES, MANY } from "@/lib/languages";
import { surahHref } from "@/lib/search";
import type { Globe } from "./palace/globe";
import { useNear, useScene } from "./palace/useScene";
import Say from "./Say";
import { sound } from "./sound";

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
/** Where each language is at home. */
const HOMES: Record<string, [lat: number, lon: number]> = {
  en: [52, -1], tr: [39, 34], fa: [32, 54], ur: [31, 71], hi: [27, 80], bn: [24, 90], ta: [11, 78], ml: [10, 76], id: [-6, 107],
  sq: [41, 20], bs: [44, 18], zh: [35, 108], nl: [52, 5], fr: [47, 2], de: [51, 11], ha: [11, 8], it: [42, 13], ms: [4, 102],
  ps: [34, 66], pt: [39, -8], ru: [56, 44], so: [5, 46], es: [40, -4], sw: [-6, 36], uz: [41, 65],
};
/** At which side of the Earth what each says floats, in degrees from the top. */
const SIDES: Record<string, number> = { en: 307, tr: 281, ml: 256, ta: 231, fa: 39, ur: 64, hi: 88, bn: 112, id: 138 };
const NAMES: Record<string, string> = { en: "English", ml: "മലയാളം", ...Object.fromEntries(LANGUAGES.map((l) => [l.code, l.name])) };
const TONGUES = Object.keys(HOMES);
/** How long each word has. */
const STAYS = 4200;

/** The open terrace. The words of an ayah come one after another over the Earth, and what each means is said where its language is spoken. */
export default function Words({ words, full, shown }: { words: { arabic: string; ml: string | null }[]; full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tongues = useRef<(HTMLSpanElement | null)[]>([]);
  const lines = useRef<(SVGPathElement | null)[]>([]);
  const near = useNear(root);
  const [at, setAt] = useState(0);

  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement): Promise<Globe> => {
    const { globe } = await import("./palace/globe");
    return globe(view, {
      family: getComputedStyle(scene.querySelector(".globe-ayah > .arabic")!).fontFamily,
      words: words.map((w) => w.arabic),
      tongues: TONGUES.map((t) => ({ home: HOMES[t], side: SIDES[t] })),
      loud: () => sound.level(),
      tell: (i, x, y, homeX, homeY, on, lit) => {
        const [el, line] = [tongues.current[i], lines.current[i]];
        if (!el || !line) return;
        // What is said stays within the window.
        const half = el.offsetWidth / 2;
        const at = Math.min(view.clientWidth - half - 8, Math.max(half + 8, x));
        el.style.transform = `translate(${at.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        el.style.setProperty("--on", on.toFixed(3));
        el.style.setProperty("--lit", lit.toFixed(3));
        const from = at + (homeX > at ? half : -half);
        line.setAttribute("d", `M${from.toFixed(1)} ${y.toFixed(1)} Q${((from + homeX) / 2).toFixed(1)} ${y.toFixed(1)} ${homeX.toFixed(1)} ${homeY.toFixed(1)}`);
        line.style.opacity = (on * (0.28 + lit * 0.72)).toFixed(3);
      },
    });
  }, [words]);
  const { state, inside, live } = useScene({ scene: root, canvas, full, wanted: shown && near, make, half: 0.22 });

  useEffect(() => {
    let next = 0;
    const here = new IntersectionObserver(([e]) => {
      clearInterval(next);
      if (e.isIntersecting && full) next = window.setInterval(() => document.hidden || setAt((n) => (n + 1) % words.length), STAYS);
    }, { rootMargin: "-30%" });
    here.observe(root.current!);
    return () => {
      here.disconnect();
      clearInterval(next);
    };
  }, [full, words]);
  useEffect(() => live.current?.say(at), [at, live, state]);

  return (
    <section ref={root} className="scene scene-words" data-place="terrace" data-track data-state={state}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/terrace/${t}.webp`} alt="" fill sizes="100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        <canvas ref={canvas} aria-hidden className="front-live" />
        <div aria-hidden className="tongues">
          <svg className="tongue-lines">{TONGUES.map((t, i) => t in SIDES && <path key={t} ref={(el) => void (lines.current[i] = el)} />)}</svg>
          {TONGUES.map((t, i) => t in SIDES && (
            <span key={t} ref={(el) => void (tongues.current[i] = el)} className="tongue" lang={t}>
              <b key={at} dir="auto">{t === "ml" ? words[at].ml : MEANINGS[t][at]}</b>
              <small>{NAMES[t]}</small>
            </span>
          ))}
        </div>
        <div className="words-first">
          <h2>Know what each word says.</h2>
        </div>
        <div className="globe-ayah">
          <p lang="ar" dir="rtl" className="arabic">
            {words.map((w, i) => <span key={i} data-on={i === at || undefined}>{w.arabic} </span>)}
          </p>
          <p key={at}>{MEANINGS.en[at]}</p>
        </div>
        <Say title={<>In your <br />own <br />language.</>} href={surahHref(94)} go="Read in your language" inert={!inside}>
          The Quran in {MANY} languages, with a meaning for every word in {Object.keys(MEANINGS).length + 1} of them.
        </Say>
      </div>
    </section>
  );
}
