"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bead } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import SearchBox from "@/components/site/SearchBox";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import { useScene } from "./palace/useScene";
import Phone, { SCREENS } from "./Phone";

/** Surahs that are often opened. */
const OFTEN = [18, 36, 55, 56, 67, 112];
/** landing.css fills the line under the name for as long. */
const STAYS = 4600;
const TITLE = ["The Quran,", "made easy."];

interface Props {
  /** Whether the page moves. */
  full: boolean;
  /** Whether the film is over, or on its way out. */
  shown: boolean;
  cover: string;
  opening: { name: string; ayahs: string[] }[];
}

/** The first screen: a palace over the clouds, which the page goes into until it stands before an open mushaf. */
export default function Front({ full, shown, cover, opening }: Props) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement) => {
    const { palace } = await import("./palace/scene");
    const letters = (of: string) => getComputedStyle(scene.querySelector(of)!).fontFamily;
    return palace(view, { family: letters(".arabic"), cover, opening, title: TITLE, face: letters("h1") });
  }, [cover, opening]);
  const { state, inside } = useScene({ scene: root, canvas, full, wanted: shown, make, half: 0.42 });
  const [at, setAt] = useState(0);
  const [chosen, setChosen] = useState(false);
  const last = useLastRead();
  const runs = full && inside && !chosen;

  useEffect(() => {
    if (!runs) return;
    const turn = setInterval(() => document.hidden || setAt((n) => (n + 1) % SCREENS.length), STAYS);
    return () => clearInterval(turn);
  }, [runs]);

  return (
    <section ref={root} className="scene scene-front" data-track data-state={state} data-inside={inside || undefined}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/palace/${t}-front.webp`} alt="" fill sizes="100vw" className={`front-still by-${t}`} draggable={false} />)}
        <canvas ref={canvas} aria-hidden className="front-live" />

        <div className="front-first" inert={inside}>
          <h1>{TITLE[0]} <br />{TITLE[1]}</h1>
          <div className="front-ask">
            <p>Read an ayah with its meaning, hear it recited, learn its words, and keep it by heart.</p>
            <div className="front-go">
              <SearchBox large />
              <Link href={last ? inSurahHref(last) : surahHref(1)} className="lit-btn springy"><span>{last ? `Continue at ${SURAHS[+last.split(":")[0] - 1].name}` : "Start reading"}</span><Bead icon="arrowRight" /></Link>
            </div>
          </div>
        </div>

        <div className="front-second" inert={!inside}>
          <div className="front-open">
            <h2>Open it <br />anywhere.</h2>
            <p>114 surahs on 604 pages, laid out as the mushaf is printed.</p>
            <nav aria-label="Often read" className="front-often">
              {OFTEN.map((id) => <Link key={id} href={surahHref(id)} className="glass springy"><b>{SURAHS[id - 1].name}</b><span lang="ar" className="arabic">{SURAHS[id - 1].arabic}</span></Link>)}
            </nav>
          </div>
          <div className="front-device">
            <Phone at={at} />
            <div role="group" aria-label="On the phone" className="front-tabs glass" data-runs={runs || undefined}>
              {SCREENS.map((s, i) => (
                <button key={s.id} type="button" aria-pressed={i === at} aria-label={s.name} title={s.name} onClick={() => {
                  setChosen(true);
                  setAt(i);
                }}>
                  <Qalam name={s.icon} size={20} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
