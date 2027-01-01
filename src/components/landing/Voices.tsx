"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import Qalam from "@/components/glass/Qalam";
import { surahHref } from "@/lib/search";
import { RECITERS } from "@/lib/types";
import type { Court } from "./palace/court";
import { useNear, useScene } from "./palace/useScene";
import Afloat from "./Afloat";
import Say from "./Say";
import Still from "./Still";
import { COURT } from "./passages";
import { faceOf, sound, useSound } from "./sound";

/** How long an ayah lasts on the water while nothing is heard, in seconds. */
const LASTS = 3.2;
/** How many rings an ayah leaves on the water while it is recited. */
const RINGS = 5;

/** How loud a voice is as it goes along an ayah: a few phrases, and a breath at the end. */
const voice = (at: number) => {
  const t = (at % LASTS) / LASTS;
  if (t > 0.8) return 0;
  return Math.sin((t / 0.8) * Math.PI) ** 0.5 * (0.55 + 0.3 * Math.sin(at * 9.1) + 0.15 * Math.sin(at * 23));
};

/** The water court. Every voice is a lantern on the pool, with the face of its reciter over it. The one that is chosen comes near. */
export default function Voices({ ayahs, full, shown }: { ayahs: Record<string, { arabic: string; en: string }>; full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const faces = useRef<(HTMLButtonElement | null)[]>([]);
  const orb = useRef<HTMLButtonElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const near = useNear(root);
  const real = useSound();
  // While nothing is heard, the voices take turns on the water by themselves, until one is chosen.
  const [turn, setTurn] = useState({ chosen: 0, heard: 0 });
  const [picked, setPicked] = useState(false);
  const own = real.on || picked;
  const chosen = own ? real.voice : turn.chosen;
  const [rings, setRings] = useState(0);
  const heard = real.on ? rings : turn.heard;
  // The ayah that is recited, or the first of those that this voice has.
  const has = COURT[chosen];
  const key = real.reciting && has.includes(real.key) ? real.key : has[0];
  const surah = +key.split(":")[0];

  const make = useCallback(async (view: HTMLCanvasElement): Promise<Court> => {
    const { court } = await import("./palace/court");
    /** As large as each was last laid out. From there it is only scaled, which costs nothing. */
    const laid = new WeakMap<HTMLElement, number>();
    let wide = view.clientWidth;
    const lay = (el: HTMLElement | null | undefined, x: number, y: number, size: number, on: number, side = 0) => {
      if (!el) return;
      let own = laid.get(el) ?? 0;
      if (Math.abs(size / own - 1) > 0.12 || !own) {
        laid.set(el, (own = Math.max(1, Math.round(size))));
        el.style.setProperty("--size", `${own}px`);
      }
      // It stays within the window.
      const edge = size / 2 + 6;
      const at = Math.min(wide - edge, Math.max(edge, x));
      el.style.transform = `translate(-50%, -50%) translate(${at.toFixed(1)}px, ${y.toFixed(1)}px) perspective(700px) rotateY(${side.toFixed(3)}rad) scale(${(size / own).toFixed(3)})`;
      el.style.setProperty("--l-on", on.toFixed(3));
    };
    return court(view, {
      many: RECITERS.length,
      sized: (w) => void (wide = w),
      face: (i, x, y, size, on, side) => lay(faces.current[i], x, y, size, on, side),
      foot: (x, y) => {
        words.current?.style.setProperty("--l-x", `${x.toFixed(1)}px`);
        words.current?.style.setProperty("--l-y", `${y.toFixed(1)}px`);
      },
      orb: (x, y, size, on) => lay(orb.current, x, y, size, on, 0.18),
    });
  }, []);
  const { state, inside, live } = useScene({ scene: root, canvas, full, wanted: shown, make, half: 0.26 });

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
      setTurn((n) => (n.heard < 2 ? { ...n, heard: n.heard + 1 } : { chosen: (n.chosen + 1) % RECITERS.length, heard: 0 }));
    }, LASTS * 1000);
    return () => {
      it.hear(null);
      clearInterval(next);
    };
  }, [full, inside, live, state]);

  // The rings gather as the ayah goes on.
  useEffect(() => {
    if (!real.on || !inside) return;
    const count = setInterval(() => sound.now.reciting && setRings(1 + Math.min(RINGS - 1, Math.floor(sound.far() * RINGS))), 200);
    return () => clearInterval(count);
  }, [real.on, inside]);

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
        <Still of={{ day: "court/day", night: "court/night" }} />
        <div ref={canvas} aria-hidden className="front-live" />
        <div className="voices-first">
          <h2>Hear it until <br />it stays.</h2>
          <p>Ten recitations of the whole Quran, each a lantern on the water.</p>
        </div>
        <div className="faces" inert={!inside} data-sound role="group" aria-label="Reciters">
          {RECITERS.map((r, i) => {
            const [face, mine] = [faceOf(i), i === chosen];
            return (
              <button key={r.id} ref={(el) => void (faces.current[i] = el)} type="button" className="face" data-hears={mine || undefined} data-mine={mine || undefined} aria-pressed={mine} aria-label={`Listen to ${r.name}`} title={r.name} onClick={() => choose(i)}>
                <span className="face-disc">
                  {face
                    ? near && <Image src={`/landing/voices/${face}.webp`} alt="" fill sizes="220px" draggable={false} />
                    : <span lang="ar" dir="rtl" className="arabic">{r.arabicName}</span>}
                </span>
                {mine && <span className="face-name">{r.name}</span>}
              </button>
            );
          })}
          <button ref={orb} type="button" data-hears className="orb" aria-label={real.reciting ? "Pause the recitation" : "Play the recitation"} onClick={play}>
            <svg viewBox="0 0 100 100" aria-hidden>
              <circle cx="50" cy="50" r="46" />
              <circle cx="50" cy="50" r="46" pathLength="1" className="orb-far" />
            </svg>
            <Qalam name={real.reciting ? "pause" : "play"} size={46} />
          </button>
        </div>
        {/* What is recited goes round the lantern that it comes from. */}
        <div ref={words} className="afloat">
          <i aria-hidden data-hears className="afloat-glow" />
          <Afloat key={key} of={key} {...ayahs[key]} by={RECITERS[chosen].name} full={full} inside={inside} heard={real.on} lasts={LASTS * 3} />
        </div>
        <Say title={<>Ten voices. <br />One Quran.</>} href={surahHref(surah)} go="Start listening" inert={!inside}>
          {real.failed ? "The recitation could not be reached. Try another voice." : "Each reciter has an ayah of their own, written as it is recited. Touch a face to hear them now."}
        </Say>
      </div>
    </section>
  );
}
