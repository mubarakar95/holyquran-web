"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { JUZ_PAGES } from "@/lib/pages";
import { prefetchPage } from "@/lib/qcf4";
import { JUZ_STARTS, SURAHS } from "@/lib/surahs";
import LivePage from "./LivePage";
import type { Hall } from "./palace/hall";
import { useNear, useScene } from "./palace/useScene";
import Say from "./Say";
import { useSound } from "./sound";

/** The parts that open one after another, and the page that each opens at. The first is what many know by heart. */
const TURNS: [juz: number, page: number][] = [[1, 1], [30, 604], [15, JUZ_PAGES[14]], [29, JUZ_PAGES[28]]];
/** How long each lies open. */
const STAYS = 6000;

/** The hall of the thirty parts. One comes out of the ring, and opens as a page of the mushaf itself. */
export default function Parts({ full, shown }: { full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const near = useNear(root);
  const [turn, setTurn] = useState(0);
  const [juz, page] = TURNS[turn];
  /** The part that lies open in the hall. */
  const [open, setOpen] = useState(0);
  const [ready, setReady] = useState(0);

  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement): Promise<Hall> => {
    const { hall } = await import("./palace/hall");
    setOpen(0);
    return hall(view, { family: getComputedStyle(scene.querySelector(".parts-letters")!).fontFamily, juz: TURNS[0][0], open: (n, is) => setOpen(is ? n : 0) });
  }, []);
  const { state, inside, live } = useScene({ scene: root, canvas, full, wanted: shown, make, half: 0.3 });

  // A page brings its own lettering. It is shown once that has come, or it would be empty boxes at first.
  useEffect(() => {
    if (!near) return;
    let gone = false;
    prefetchPage(page).catch(() => {}).then(() => gone || setReady(page));
    return () => {
      gone = true;
    };
  }, [near, page]);
  useEffect(() => live.current?.pick(juz), [juz, live, state]);

  const lies = state === "flat" || (state === "live" && open === juz && ready === page);
  useEffect(() => {
    // Once it has come into view.
    const wait = setTimeout(() => live.current?.cover(lies), lies ? 600 : 0);
    return () => clearTimeout(wait);
  }, [lies, live]);
  // While the opening of the Quran is recited, it is what lies open.
  const { reciting, key } = useSound();
  const held = reciting && key.startsWith("1:");
  useEffect(() => {
    if (held) setTurn(0); // eslint-disable-line react-hooks/set-state-in-effect
  }, [held]);
  useEffect(() => {
    if (!lies || !inside || !full || held) return;
    prefetchPage(TURNS[(turn + 1) % TURNS.length][1]).catch(() => {});
    const next = setInterval(() => document.hidden || setTurn((turn + 1) % TURNS.length), STAYS);
    return () => clearInterval(next);
  }, [lies, inside, full, turn, held]);

  const [surah, ayah] = JUZ_STARTS[juz - 1];

  return (
    <section ref={root} className="scene scene-parts" data-place="hall" data-track data-state={state} data-inside={inside || undefined} data-open={lies || undefined}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/hall/${t}.webp`} alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        <div ref={canvas} aria-hidden className="front-live" />
        <span aria-hidden lang="ar" className="arabic parts-letters" />

        <div className="parts-first">
          <h2>Every page <br />in its place.</h2>
          <p>30 juz and 604 pages, with fifteen lines on each.</p>
        </div>

        {/* It is shown here, and used in the mushaf. */}
        <div className="parts-page" inert><LivePage page={ready || page} ready={ready > 0} /></div>
        <Say title={<>It stays <br />where you <br />learnt it.</>} href="/mushaf" go="Open the mushaf" inert={!inside}>
          Every line ends where it does in the Madinah mushaf.
        </Say>
        <div aria-hidden className="parts-juz">
          <DotNumber text={String(juz)} height={96} />
          <b>Juz {juz}</b>
          <span>From {SURAHS[surah - 1].name} {surah}:{ayah}</span>
        </div>
      </div>
    </section>
  );
}
