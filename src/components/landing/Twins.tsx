"use client";

import Image from "next/image";
import { useCallback, useRef } from "react";
import { auraStyle } from "@/lib/aura";
import { SURAHS } from "@/lib/surahs";
import type { Drawn } from "./palace/view";
import { useNear, useScene } from "./palace/useScene";
import Petals from "./Petals";
import Say from "./Say";

interface Props {
  pair: { surah: number; ayah: number; words: { text: string; only: boolean }[] }[];
  /** How many pairs of ayahs are easily mixed up. */
  pairs: number;
  full: boolean;
  shown: boolean;
}

/** The hall of many arches. Two ayahs that are nearly the same are laid over one another, and what sets them apart is left. */
export default function Twins({ pair, pairs, full, shown }: Props) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const near = useNear(root);
  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement): Promise<Drawn> => {
    const { panes } = await import("./palace/panes");
    return panes(view, {
      family: getComputedStyle(scene.querySelector(".twins .arabic")!).fontFamily,
      pair: pair.map((p) => ({ name: `${SURAHS[p.surah - 1].name} ${p.surah}:${p.ayah}`, words: p.words })),
    });
  }, [pair]);
  const { state, inside } = useScene({ scene: root, canvas, full, wanted: shown, make, half: 0.22 });

  return (
    <section ref={root} className="scene scene-twins" data-place="arches" data-track data-state={state}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/arches/${t}.webp`} alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        <div ref={canvas} aria-hidden className="front-live" />
        {full && <Petals />}
        <div className="twins-first">
          <h2>Two ayahs, <br />one word apart.</h2>
        </div>
        {/* What the panes say, for those who hear the page, and where there is no 3D. */}
        <div className="twins">
          {pair.map((p, i) => (
            <div key={p.surah} className="glass-card" style={auraStyle(i ? "sage" : "clay")}>
              <span className="twins-head"><b>{SURAHS[p.surah - 1].name}</b> <small className="tabular-nums">{p.surah}:{p.ayah}</small></span>
              <span lang="ar" dir="rtl" className="arabic">{p.words.map((w, k) => <span key={k}>{w.only ? <mark>{w.text}</mark> : w.text} </span>)}</span>
            </div>
          ))}
        </div>
        <Say title={<>Never mix <br />them up.</>} href="/mushtabihat" go="Practise similar verses" inert={!inside}>
          {pairs} pairs of ayahs that are easily confused, side by side, until you can tell them apart.
        </Say>
      </div>
    </section>
  );
}
