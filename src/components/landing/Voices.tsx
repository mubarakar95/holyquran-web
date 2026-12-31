"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { surahHref } from "@/lib/search";
import { RECITERS } from "@/lib/types";
import type { Court } from "./palace/court";
import { useScene } from "./palace/useScene";
import Say from "./Say";

/** How long an ayah lasts on the water, in seconds, and how often it is heard in one voice. */
const [LASTS, TIMES] = [3.2, 5];

/** How loud a voice is as it goes along an ayah: a few phrases, and a breath at the end. */
const voice = (at: number) => {
  const t = (at % LASTS) / LASTS;
  if (t > 0.8) return 0;
  return Math.sin((t / 0.8) * Math.PI) ** 0.5 * (0.55 + 0.3 * Math.sin(at * 9.1) + 0.15 * Math.sin(at * 23));
};

/** The water court. Every voice is a lantern on the pool. An ayah is heard again and again, and each time leaves a ring. */
export default function Voices({ full, shown }: { full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLParagraphElement>(null);
  const [near, setNear] = useState(false);
  const [{ chosen, heard }, setNow] = useState({ chosen: 0, heard: 0 });

  const make = useCallback(async (view: HTMLCanvasElement): Promise<Court> => {
    const { court } = await import("./palace/court");
    return court(view, {
      many: RECITERS.length,
      name: (x, y, on) => {
        const { style } = label.current!;
        style.setProperty("--at", `${x.toFixed(1)}px ${y.toFixed(1)}px`);
        style.setProperty("--on", on.toFixed(3));
      },
    });
  }, []);
  const { state, inside, live } = useScene({ scene: root, canvas, full, wanted: shown && near, make, half: 0.26 });

  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      setNear(true);
    }, { rootMargin: "150%" });
    seen.observe(root.current!);
    return () => seen.disconnect();
  }, []);

  useEffect(() => live.current?.choose(chosen), [chosen, live, state]);
  // A page that keeps still shows an ayah that has been heard a few times.
  useEffect(() => live.current?.keep(full ? heard : 3), [full, heard, live, state]);
  useEffect(() => {
    const it = live.current;
    if (!it || !full || !inside) return;
    const begun = performance.now();
    it.hear(() => voice((performance.now() - begun) / 1000));
    const next = setInterval(() => {
      if (document.hidden) return;
      setNow((n) => (n.heard < TIMES ? { ...n, heard: n.heard + 1 } : { chosen: (n.chosen + 1) % RECITERS.length, heard: 0 }));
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

  return (
    <section ref={root} className="scene scene-voices" data-track data-state={state}>
      <div className="scene-view" onPointerMove={move}>
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/court/${t}.webp`} alt="" fill sizes="100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        <canvas ref={canvas} aria-hidden className="front-live" />
        <div className="voices-first">
          <h2>Hear it until <br />it stays.</h2>
          <p>Ten recitations of the whole Quran, each a lantern on the water.</p>
        </div>
        <p ref={label} aria-hidden className="voices-name"><span key={chosen}>{RECITERS[chosen].name}</span></p>
        <Say title={<>Once more. <br />And again.</>} href={surahHref(1)} go="Start listening" inert={!inside}>
          Repeat an ayah as often as you need. Each time leaves its ring.
        </Say>
      </div>
    </section>
  );
}
