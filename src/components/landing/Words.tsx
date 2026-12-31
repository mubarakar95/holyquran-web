"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { MANY } from "@/lib/languages";
import { surahHref } from "@/lib/search";
import type { Globe } from "./palace/globe";
import { useScene } from "./palace/useScene";
import Say from "./Say";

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
/** How long each word has. */
const STAYS = 3600;

/** The open terrace. The words of an ayah come one after another in the globe, and what each means goes round it in many languages. */
export default function Words({ words, full, shown }: { words: { arabic: string; ml: string | null }[]; full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [at, setAt] = useState(0);

  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement): Promise<Globe> => {
    const { globe } = await import("./palace/globe");
    return globe(view, {
      family: getComputedStyle(scene.querySelector(".globe-ayah > .arabic")!).fontFamily,
      words: words.map((w) => w.arabic),
      meanings: words.map((w, i) => [...Object.values(MEANINGS).map((m) => m[i]), w.ml ?? ""].filter(Boolean)),
    });
  }, [words]);
  const { state, inside, live } = useScene({ scene: root, canvas, full, wanted: shown && near, make, half: 0.22 });

  useEffect(() => {
    let next = 0;
    const seen = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setNear(true);
    }, { rootMargin: "150%" });
    const here = new IntersectionObserver(([e]) => {
      clearInterval(next);
      if (e.isIntersecting && full) next = window.setInterval(() => document.hidden || setAt((n) => (n + 1) % words.length), STAYS);
    }, { rootMargin: "-30%" });
    seen.observe(root.current!);
    here.observe(root.current!);
    return () => {
      seen.disconnect();
      here.disconnect();
      clearInterval(next);
    };
  }, [full, words]);
  useEffect(() => live.current?.say(at), [at, live, state]);

  return (
    <section ref={root} className="scene scene-words" data-track data-state={state}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/terrace/${t}.webp`} alt="" fill sizes="100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        <canvas ref={canvas} aria-hidden className="front-live" />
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
