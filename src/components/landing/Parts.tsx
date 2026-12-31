"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { Bead } from "@/components/glass/kit";
import { JUZ_PAGES, juzOfPage, PAGES } from "@/lib/pages";
import { prefetchPage } from "@/lib/qcf4";
import { JUZ_STARTS, SURAHS } from "@/lib/surahs";
import LivePage from "./LivePage";
import type { Hall } from "./palace/hall";
import { useScene } from "./palace/useScene";

/** Al-Ikhlas, Al-Falaq and An-Nas, which many know by heart. */
const FIRST = 604;
const ALL = Array.from({ length: JUZ_PAGES.length }, (_, i) => i + 1);

/** The hall of the thirty parts. One comes out of the ring, and opens as a page of the mushaf itself. */
export default function Parts({ full, shown }: { full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [page, setPage] = useState(FIRST);
  const [juz, setJuz] = useState(juzOfPage(FIRST));
  /** The part that lies open in the hall. */
  const [open, setOpen] = useState(0);
  const [ready, setReady] = useState(0);

  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement): Promise<Hall> => {
    const { hall } = await import("./palace/hall");
    return hall(view, { family: getComputedStyle(scene.querySelector(".parts-letters")!).fontFamily, juz: juzOfPage(FIRST), open: (n, is) => setOpen(is ? n : 0) });
  }, []);
  const { state, inside, live } = useScene({ scene: root, canvas, full, wanted: shown && near, make, half: 0.36 });

  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      setNear(true);
    }, { rootMargin: "150%" });
    seen.observe(root.current!);
    return () => seen.disconnect();
  }, []);

  // A page brings its own lettering. It is shown once that has come, or it would be empty boxes at first.
  useEffect(() => {
    if (!near) return;
    let gone = false;
    prefetchPage(page).catch(() => {}).then(() => gone || setReady(page));
    return () => {
      gone = true;
    };
  }, [near, page]);

  // The numbers go along with the part that is chosen.
  useEffect(() => {
    const [row, on] = [strip.current!, strip.current!.children[juz - 1] as HTMLElement];
    row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: full ? "smooth" : "auto" });
  }, [juz, full]);

  const choose = (n: number) => {
    if (n === juz) return;
    live.current?.pick(n);
    setJuz(n);
    setPage(JUZ_PAGES[n - 1]);
  };
  const turnTo = (n: number) => {
    setPage(n);
    if (juzOfPage(n) === juz) return;
    // The page is open already, so nothing has to be fetched from the ring.
    live.current?.pick(juzOfPage(n), true);
    setJuz(juzOfPage(n));
    setOpen(juzOfPage(n));
  };

  const [surah, ayah] = JUZ_STARTS[juz - 1];
  const until = (JUZ_PAGES[juz] ?? PAGES + 1) - 1;
  const lies = state === "flat" || (open === juz && ready === page);
  useEffect(() => {
    // Once it has come into view.
    const wait = setTimeout(() => live.current?.cover(lies), lies ? 600 : 0);
    return () => clearTimeout(wait);
  }, [lies, live]);

  return (
    <section ref={root} className="scene scene-parts" data-track data-state={state} data-open={lies || undefined}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/hall/${t}.webp`} alt="" fill sizes="100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        <canvas ref={canvas} aria-hidden className="front-live" />
        <span aria-hidden lang="ar" className="arabic parts-letters" />

        <div className="parts-first">
          <h2>Every page <br />in its place.</h2>
          <p>30 juz, 604 pages, fifteen lines on each. The lines end where those of the Madinah mushaf end, so an ayah stays where you learnt it.</p>
        </div>

        <div className="parts-second" inert={!inside}>
          <div className="parts-page"><LivePage page={ready || page} ready={ready > 0} onPage={turnTo} /></div>
          <div className="parts-pick glass-card">
            <div className="parts-name" aria-live="polite">
              <DotNumber text={String(juz)} height={46} />
              <span><b>Juz {juz}</b><small>Begins at {SURAHS[surah - 1].name} {surah}:{ayah}</small><small>Pages {JUZ_PAGES[juz - 1]} to {until}</small></span>
            </div>
            <div ref={strip} role="group" aria-label="Choose a juz" className="parts-all">
              {ALL.map((n) => <button key={n} type="button" aria-label={`Juz ${n}`} aria-pressed={n === juz} onClick={() => choose(n)}>{n}</button>)}
            </div>
            <Link href={`/page/${page}`} className="lit-btn springy"><span>Open this page</span><Bead icon="arrowRight" /></Link>
          </div>
          <p className="parts-hint glass-card"><Bead icon="mushaf" size={42} /><span><b>Press any word</b><small>Its meaning appears over it. The edges turn the pages.</small></span></p>
        </div>
      </div>
    </section>
  );
}
