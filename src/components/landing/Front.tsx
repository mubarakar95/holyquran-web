"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import { useScene } from "./palace/useScene";
import Phone, { SCREENS } from "./Phone";
import { Go } from "./Say";

/** How long each screen stays on the phone. */
const STAYS = 3400;
const TITLE = ["The Quran,", "made easy."];
/** What is on the cover of the mushaf. */
const NAME = ["القرآن", "الكريم"];
/** Al-Waqi'ah 77 and 78, from public/quran-text.json, over the name and under it. */
const AYAHS = ["إِنَّهُۥ لَقُرۡءَانٞ كَرِيمٞ", "فِي كِتَٰبٖ مَّكۡنُونٖ"];

interface Props {
  /** Whether the page moves. */
  full: boolean;
  /** Whether the film is over, or on its way out. */
  shown: boolean;
}

/** The first screen: a palace over the clouds, which the page goes into until it stands before an open mushaf. */
export default function Front({ full, shown }: Props) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement) => {
    const { palace } = await import("./palace/scene");
    const letters = (of: string) => getComputedStyle(scene.querySelector(of)!).fontFamily;
    return palace(view, { family: letters(".arabic"), name: NAME, ayahs: AYAHS, title: TITLE, face: letters("h1") });
  }, []);
  const { state, inside } = useScene({ scene: root, canvas, full, wanted: shown, make, half: 0.42 });
  const [at, setAt] = useState(0);
  const last = useLastRead();
  const runs = full && inside;

  useEffect(() => {
    if (!runs) return;
    const turn = setInterval(() => document.hidden || setAt((n) => (n + 1) % SCREENS.length), STAYS);
    return () => clearInterval(turn);
  }, [runs]);

  return (
    <section ref={root} className="scene scene-front" data-place="palace" data-track data-state={state} data-inside={inside || undefined}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/palace/${t}-front.webp`} alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" className={`front-still by-${t}`} draggable={false} />)}
        <div ref={canvas} aria-hidden className="front-live" />
        {/* The scene asks this for the lettering of the mushaf. */}
        <span aria-hidden lang="ar" className="arabic" />

        <div className="front-first" inert={inside}>
          <h1>{TITLE[0]} <br />{TITLE[1]}</h1>
          <div className="front-ask">
            <p>Read it, hear it, understand its words, and keep it by heart.</p>
            <Go href={last ? inSurahHref(last) : surahHref(1)}>{last ? `Continue at ${SURAHS[+last.split(":")[0] - 1].name}` : "Start reading"}</Go>
          </div>
        </div>

        <div className="front-second" inert={!inside}>
          <div className="front-open">
            <h2>Open it <br />anywhere.</h2>
            <p>114 surahs on 604 pages, laid out as the mushaf is printed.</p>
          </div>
          <div className="front-device"><Phone at={at} /></div>
        </div>
      </div>
    </section>
  );
}
