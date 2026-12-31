"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bead } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import SearchBox from "@/components/site/SearchBox";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import type { Palace } from "./palace/scene";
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
  const moves = useRef(full);
  const [state, setState] = useState<"waits" | "live" | "flat">("waits");
  const [inside, setInside] = useState(false);
  const [at, setAt] = useState(0);
  const [chosen, setChosen] = useState(false);
  const last = useLastRead();
  const runs = full && inside && !chosen;

  useEffect(() => {
    moves.current = full;
  }, [full]);
  useEffect(() => {
    if (!runs) return;
    const turn = setInterval(() => document.hidden || setAt((n) => (n + 1) % SCREENS.length), STAYS);
    return () => clearInterval(turn);
  }, [runs]);

  useEffect(() => {
    if (!shown) return;
    const [scene, view] = [root.current!, canvas.current!];
    let it: Palace | undefined;
    let [gone, frame, seen, was, begun, p, wasFull] = [false, 0, true, 0, 0, -1, true];
    const hand = { x: 0, y: 0 };
    const draw = (now: number) => {
      frame = 0;
      if (gone || !it || !seen) return;
      const past = Math.min(0.05, (now - was) / 1000);
      was = now;
      begun ||= now;
      const calm = !moves.current;
      const { top, height } = scene.getBoundingClientRect();
      const to = Math.min(1, Math.max(0, -top / Math.max(1, height - window.innerHeight)));
      const still = calm && !wasFull && to === p;
      p = p < 0 || calm ? to : p + (to - p) * Math.min(1, past * 6);
      wasFull = !calm;
      if (!still) it.draw(p, calm ? 1 : Math.min(1, (now - begun) / 2200), calm ? 0 : now / 1000, hand.x, hand.y, past, calm);
      frame = requestAnimationFrame(draw);
    };
    const soon = () => void (frame ||= requestAnimationFrame(draw));
    const again = () => {
      p = -1;
      soon();
    };
    const point = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      hand.x = (e.clientX / window.innerWidth) * 2 - 1;
      hand.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const eye = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) soon();
    });
    const box = new ResizeObserver(() => {
      it?.size(view.clientWidth, view.clientHeight);
      again();
    });
    const theme = new MutationObserver(() => void it?.theme().then(again, () => {}));
    const lost = (e: Event) => {
      e.preventDefault();
      setState("flat");
    };
    const family = getComputedStyle(scene.querySelector(".arabic")!).fontFamily;
    const face = getComputedStyle(scene.querySelector("h1")!).fontFamily;
    import("./palace/scene")
      .then(({ palace }) => palace(view, { family, cover, opening, title: TITLE, face }))
      .then((made) => {
        if (gone) return made.dispose();
        it = made;
        eye.observe(scene);
        box.observe(view);
        theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
        soon();
        setState("live");
      })
      // Without WebGL the picture stands still, with the title over it.
      .catch(() => gone || setState("flat"));
    const scroll = () => setInside(-scene.getBoundingClientRect().top > (scene.offsetHeight - window.innerHeight) * 0.42);
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pointermove", point, { passive: true });
    view.addEventListener("webglcontextlost", lost);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      for (const o of [eye, box, theme]) o.disconnect();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pointermove", point);
      view.removeEventListener("webglcontextlost", lost);
      it?.dispose();
    };
  }, [shown, cover, opening]);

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
