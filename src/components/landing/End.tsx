"use client";

import Image from "next/image";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { MANY } from "@/lib/languages";
import { HOME } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";
import { useNear, useScene } from "./palace/useScene";
import { Go } from "./Say";

/** Some that many begin with, or go back to. */
const WALK = [1, 36, 18, 55, 67, 12, 112, 19, 56, 93, 2, 97, 78, 31, 49, 114];

/** The end of the day, with a star over the lake for every surah. What is under it goes over the same lake. */
export default function End({ full, shown, children }: { full: boolean; shown: boolean; children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const near = useNear(root);
  const [said, setSaid] = useState<number | null>(null);
  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement) => {
    const { stars } = await import("./palace/stars");
    return stars(view, { ayahs: SURAHS.map((s) => s.ayahs), walk: WALK, hold: scene.querySelector(".end-hold")!, spot: scene.querySelector(".end-name")!, say: setSaid });
  }, []);
  const { state } = useScene({ scene: root, canvas, full, wanted: shown, make, half: 0.5 });
  const surah = said ? SURAHS[said - 1] : null;

  return (
    <section ref={root} className="scene scene-end" data-place="lake" data-track data-state={state}>
      <div className="scene-view">
        <Image src="/landing/lake/night.webp" alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" loading={near ? "eager" : "lazy"} className="front-still" draggable={false} />
        <div ref={canvas} aria-hidden className="front-live" />
      </div>
      <div className="end-hold">
        <div className="end-words">
          <div className="end-name" aria-hidden>
            {surah && <p key={surah.id}><span lang="ar" dir="rtl" className="arabic">{surah.arabic}</span><small>{surah.name}, {surah.ayahs} ayahs</small></p>}
          </div>
          <h2>Where will <br />you begin?</h2>
          <p>{SURAHS.length} surahs, in {MANY} languages. Free to use, and no account needed to read or listen.</p>
          <Go href={HOME}>Open the Quran</Go>
        </div>
      </div>
      {children}
    </section>
  );
}
