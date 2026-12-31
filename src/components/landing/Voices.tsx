"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import Qalam from "@/components/glass/Qalam";
import { surahHref } from "@/lib/search";
import { RECITERS } from "@/lib/types";
import type { Court } from "./palace/court";
import { useNear, useScene } from "./palace/useScene";
import Say from "./Say";
import { faceOf, sound, TIMES, useSound } from "./sound";

/** How long an ayah lasts on the water while nothing is heard, in seconds. */
const LASTS = 3.2;
const SAID = ["Once more", "And again"];

/** How loud a voice is as it goes along an ayah: a few phrases, and a breath at the end. */
const voice = (at: number) => {
  const t = (at % LASTS) / LASTS;
  if (t > 0.8) return 0;
  return Math.sin((t / 0.8) * Math.PI) ** 0.5 * (0.55 + 0.3 * Math.sin(at * 9.1) + 0.15 * Math.sin(at * 23));
};

/** The water court. Every voice is a lantern on the pool, with the face of its reciter over it. The one that is chosen comes near, and what it says goes round it. */
export default function Voices({ ayah, full, shown }: { ayah: string; full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const faces = useRef<(HTMLButtonElement | null)[]>([]);
  const orb = useRef<HTMLButtonElement>(null);
  const near = useNear(root);
  const real = useSound();
  // While nothing is heard, the voices take turns on the water by themselves, until one is chosen.
  const [turn, setTurn] = useState({ chosen: 0, heard: 0 });
  const [picked, setPicked] = useState(false);
  const own = real.on || picked;
  const chosen = own ? real.voice : turn.chosen;
  const heard = real.on ? real.heard : turn.heard;

  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement): Promise<Court> => {
    const { court } = await import("./palace/court");
    const lay = (el: HTMLElement | null | undefined, x: number, y: number, size: number, on: number, side = 0) => {
      if (!el) return;
      // It stays within the window.
      const edge = size / 2 + 6;
      const at = Math.min(view.clientWidth - edge, Math.max(edge, x));
      el.style.transform = `translate(-50%, -50%) translate(${at.toFixed(1)}px, ${y.toFixed(1)}px) perspective(700px) rotateY(${side.toFixed(3)}rad)`;
      el.style.setProperty("--size", `${size.toFixed(1)}px`);
      el.style.setProperty("--on", on.toFixed(3));
    };
    return court(view, {
      many: RECITERS.length,
      family: getComputedStyle(scene.querySelector(".voices-ayah")!).fontFamily,
      ayah,
      said: SAID,
      face: (i, x, y, size, on, side) => lay(faces.current[i], x, y, size, on, side),
      orb: (x, y, size, on) => lay(orb.current, x, y, size, on, 0.18),
    });
  }, [ayah]);
  const { state, inside, live } = useScene({ scene: root, canvas, full, wanted: shown && near, make, half: 0.26 });

  useEffect(() => live.current?.choose(chosen), [chosen, live, state]);
  // A page that keeps still shows an ayah that has been heard a few times.
  useEffect(() => live.current?.keep(full || real.on ? heard : 3), [full, heard, live, state, real.on]);
  useEffect(() => {
    const it = live.current;
    if (!it || !full || !inside) return;
    const begun = performance.now();
    it.hear(() => (sound.now.on ? sound.level() : voice((performance.now() - begun) / 1000)));
    const next = setInterval(() => {
      if (document.hidden || sound.now.on) return;
      setTurn((n) => (n.heard < TIMES ? { ...n, heard: n.heard + 1 } : { chosen: (n.chosen + 1) % RECITERS.length, heard: 0 }));
    }, LASTS * 1000);
    return () => {
      it.hear(null);
      clearInterval(next);
    };
  }, [full, inside, live, state]);

  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !full) return;
    const { left, top } = canvas.current!.getBoundingClientRect();
    live.current?.touch(e.clientX - left, e.clientY - top);
  };
  const choose = (i: number) => {
    setPicked(true);
    sound.choose(i);
  };
  const play = () => {
    // What is on the water is what is heard.
    if (!own && turn.chosen !== real.voice) choose(turn.chosen);
    else sound.play();
    setPicked(true);
  };

  return (
    <section ref={root} className="scene scene-voices" data-place="court" data-track data-state={state}>
      <div className="scene-view" onPointerMove={move}>
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/court/${t}.webp`} alt="" fill sizes="100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        <canvas ref={canvas} aria-hidden className="front-live" />
        <div className="voices-first">
          <h2>Hear it until <br />it stays.</h2>
          <p>Ten recitations of the whole Quran, each a lantern on the water.</p>
        </div>
        <div className="faces" inert={!inside} data-sound role="group" aria-label="Reciters">
          {RECITERS.map((r, i) => {
            const [face, mine] = [faceOf(i), i === chosen];
            return (
              <button key={r.id} ref={(el) => void (faces.current[i] = el)} type="button" className="face" data-mine={mine || undefined} aria-pressed={mine} aria-label={`Listen to ${r.name}`} title={r.name} onClick={() => choose(i)}>
                <span className="face-disc">
                  {face
                    ? near && <Image src={`/landing/voices/${face}.webp`} alt="" fill sizes="220px" draggable={false} />
                    : <span lang="ar" dir="rtl" className="arabic">{r.arabicName}</span>}
                </span>
                {mine && <span className="face-name">{r.name}</span>}
              </button>
            );
          })}
          <button ref={orb} type="button" className="orb" aria-label={real.reciting ? "Pause the recitation" : "Play the recitation"} onClick={play}>
            <svg viewBox="0 0 100 100" aria-hidden>
              <circle cx="50" cy="50" r="46" />
              <circle cx="50" cy="50" r="46" pathLength="1" className="orb-far" />
              {/* One for each time it has been heard. */}
              {Array.from({ length: TIMES }, (_, i) => {
                const a = ((i - (TIMES - 1) / 2) * 19 * Math.PI) / 180;
                return <circle key={i} cx={50 + Math.sin(a) * 36} cy={50 + Math.cos(a) * 36} r="2.6" className="orb-time" data-on={i < heard || undefined} />;
              })}
            </svg>
            <Qalam name={real.reciting ? "pause" : "play"} size={46} />
          </button>
        </div>
        <p lang="ar" dir="rtl" className="arabic voices-ayah">{ayah}</p>
        <Say title={<>Once more. <br />And again.</>} href={surahHref(55)} go="Start listening" inert={!inside}>
          {real.failed ? "The recitation could not be reached. Try another voice." : "Choose a voice, and stay with an ayah for as long as you need. Each time leaves its ring."}
        </Say>
      </div>
    </section>
  );
}
