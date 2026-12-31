"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { prefetchPage } from "@/lib/qcf4";
import LivePage from "./LivePage";
import type { Drawn } from "./palace/view";
import { useNear, useScene } from "./palace/useScene";
import Say from "./Say";
import { sound } from "./sound";

/** The page that most people begin with, and how many words are on it. */
const PAGE = 604;
/** The three strands of a day of hifz, as the app has them. */
const STRANDS = [["New", "Learned today"], ["Recent", "Still settling"], ["Older", "Held, and gone over"]] as const;
/** How long a word takes to say, and how long the whole page is looked at. */
const [WORD, REST] = [430, 2600];
/** The word that is slipped on, to be seen put right. */
const SLIP = "113:4:2";

/** The school. The words of a page go, and come back as they are said from memory. Then a lamp is lit for every juz. */
export default function Hifz({ ayahs, full, shown }: { ayahs: string[]; full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const strands = useRef<(HTMLDivElement | null)[]>([]);
  const near = useNear(root);
  const [ready, setReady] = useState(false);
  const [said, setSaid] = useState(0);
  const make = useCallback(async (view: HTMLCanvasElement): Promise<Drawn> => {
    const { lamps } = await import("./palace/lamps");
    return lamps(view, {
      loud: () => sound.level(),
      strand: (i, x, y, unit, on) => {
        const el = strands.current[i];
        if (!el) return;
        el.style.setProperty("--x", `${x.toFixed(1)}px`);
        el.style.setProperty("--y", `${y.toFixed(1)}px`);
        el.style.setProperty("--unit", `${unit.toFixed(1)}px`);
        el.style.setProperty("--own", on.toFixed(3));
      },
    });
  }, []);
  const { state, inside } = useScene({ scene: root, canvas, full, wanted: shown && near, make, half: 0.56 });

  useEffect(() => {
    if (!near) return;
    let gone = false;
    prefetchPage(PAGE).catch(() => {}).then(() => gone || setReady(true));
    return () => {
      gone = true;
    };
  }, [near]);

  // It is recited only while it is looked at.
  useEffect(() => {
    if (!ready || !full) return;
    const box = page.current!;
    const words = () => [...box.querySelectorAll<HTMLElement>("[data-word]")];
    let [at, next] = [-1, 0];
    const step = () => {
      const gone = +root.current!.style.getPropertyValue("--p");
      if (document.hidden || gone < 0.15 || gone > 0.52 || performance.now() < next) return;
      const all = words();
      if (!all.length) return;
      if (at < 0) {
        // All of them go, from the top of the page.
        all.forEach((w, i) => {
          delete w.dataset.slip;
          w.style.transitionDelay = `${i * 22}ms`;
          w.dataset.said = "no";
        });
        at = 0;
        setSaid(0);
        next = performance.now() + 700 + all.length * 22 + 900;
        return;
      }
      if (at === all.length) {
        delete all[at - 1].dataset.now;
        at = -1;
        next = performance.now() + REST;
        return;
      }
      if (at) delete all[at - 1].dataset.now;
      const word = all[at];
      word.style.transitionDelay = "0s";
      word.dataset.said = "yes";
      word.dataset.now = "";
      const slip = word.dataset.word === SLIP;
      if (slip) word.dataset.slip = "";
      const last = all[at + 1]?.dataset.word?.split(":")[1] !== word.dataset.word?.split(":")[1];
      setSaid(++at);
      // A breath after each ayah.
      next = performance.now() + (slip ? 1500 : last ? 620 : 0);
    };
    const turn = setInterval(step, WORD);
    return () => {
      clearInterval(turn);
      for (const w of words()) {
        delete w.dataset.said;
        delete w.dataset.now;
        delete w.dataset.slip;
      }
    };
  }, [ready, full]);

  return (
    <section ref={root} className="scene scene-hifz" data-place="school" data-track data-state={state}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/school/${t}.webp`} alt="" fill sizes="100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        <canvas ref={canvas} aria-hidden className="front-live" />

        <div className="hifz-first">
          <h2>Carry it <br />in your heart.</h2>
          <p>A few ayahs a day, and a light for every juz you keep.</p>
        </div>

        <div className="say hifz-tell">
          <h2>Say it <br />from <br />memory.</h2>
          <p>The words hide, and come back one by one as you recite. A slip is shown right where it happens.</p>
        </div>
        <div ref={page} className="hifz-page" inert><LivePage page={PAGE} ready={ready} /></div>
        {/* Without motion the page is only shown, and nothing is counted. */}
        {full && <div aria-hidden className="hifz-count">
          <span className="hifz-wave">{Array.from({ length: 15 }, (_, i) => <i key={i} style={{ animationDelay: `${-(i * 7) % 11 * 0.13}s` }} />)}</span>
          <DotNumber text={String(said)} height={84} />
          <b>words from memory</b>
        </div>}

        <div className="strands">
          {STRANDS.map(([name, told], i) => (
            <div key={name} ref={(el) => void (strands.current[i] = el)} className="strand" style={{ "--i": i } as React.CSSProperties}>
              <span className="strand-head"><i aria-hidden /><b>{name}</b></span>
              <span lang="ar" dir="rtl" className="arabic">{ayahs[i]}</span>
              <small>{told}</small>
            </div>
          ))}
        </div>
        <Say title={<>Keep what <br />you learn.</>} href="/demo" go="Try the hifz app" inert={!inside}>
          What is learned fades, unless it is gone over. So each day brings something new, something recent and something older, at the time you would begin to lose it.
        </Say>
      </div>
    </section>
  );
}
