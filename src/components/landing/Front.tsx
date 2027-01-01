"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import { AYAHS, NAME } from "./palace/name";
import { useScene } from "./palace/useScene";
import Podium, { SCREENS } from "./Podium";
import { Go } from "./Say";

/** How long each screen stays on the phone. */
const STAYS = 3400;
const TITLE = ["The Quran,", "made easy."];
interface Props {
  /** Whether the page moves. */
  full: boolean;
  /** Whether it is to be made, which it is before the film is over. */
  shown: boolean;
  /** Whether the film still lies over it. */
  asleep: boolean;
  /** Whether one comes to it from the end of the film. */
  met: RefObject<boolean>;
  onReady: () => void;
}

/** The first screen: a palace over the clouds, which the page goes into until it stands before an open mushaf. */
export default function Front({ full, shown, asleep, met, onReady }: Props) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const podium = useRef<HTMLDivElement>(null);
  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement) => {
    const { palace } = await import("./palace/scene");
    const stand = (x: number, y: number, unit: number) => {
      for (const [name, of] of [["--sx", x], ["--sy", y], ["--unit", unit]] as const) podium.current?.style.setProperty(name, `${of.toFixed(1)}px`);
    };
    const letters = (of: string) => getComputedStyle(scene.querySelector(of)!).fontFamily;
    return palace(view, { family: letters(".arabic"), name: NAME, ayahs: AYAHS, title: TITLE, face: letters("h1"), met: () => met.current, stand });
  }, [met]);
  const { state, inside } = useScene({ scene: root, canvas, full, wanted: shown, asleep, make, half: 0.42 });
  useEffect(() => {
    if (state !== "waits") onReady();
  }, [state, onReady]);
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
            <p>Read it, hear it, and learn it by heart, with an AI that listens as you recite.</p>
            <Go href={last ? inSurahHref(last) : surahHref(1)}>{last ? `Continue at ${SURAHS[+last.split(":")[0] - 1].name}` : "Start reading"}</Go>
          </div>
        </div>

        <div className="front-second" inert={!inside}>
          <div className="front-open">
            <h2>Open it <br />anywhere.</h2>
            <p>114 surahs on 604 pages, laid out as the mushaf is printed.</p>
          </div>
        </div>
        <Podium ref={podium} at={at} />
      </div>
    </section>
  );
}
