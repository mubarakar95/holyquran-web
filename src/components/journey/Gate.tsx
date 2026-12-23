"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { HOME } from "@/lib/site";

const ROUND = Math.PI * 2;

/** The way in: a pane of frost, which clears as a circle is drawn on it. */
export default function Gate({ share, full, onOpen, onMotion }: { share: number; full: boolean; onOpen: () => void; onMotion: () => void }) {
  const ready = share >= 1;
  const pane = useRef<HTMLDivElement>(null);
  const [going, setGoing] = useState(false);
  const hand = useRef({ angle: 0, turn: 0, drawn: 0, down: false, done: false, frame: 0 });

  const show = (drawn: number) => pane.current!.style.setProperty("--drawn", Math.min(1, drawn).toFixed(4));
  const finish = () => {
    const h = hand.current;
    if (h.done) return;
    h.done = true;
    cancelAnimationFrame(h.frame);
    show(1);
    setGoing(true);
    setTimeout(onOpen, full ? 900 : 350);
  };
  /** Draws what is left by itself, or lets go of what was not finished. */
  const run = (to: 0 | 1) => {
    const h = hand.current;
    cancelAnimationFrame(h.frame);
    const step = () => {
      h.drawn += to ? 0.022 : -0.04;
      if (to ? h.drawn >= 1 : h.drawn <= 0) {
        h.drawn = to;
        show(to);
        return to ? finish() : undefined;
      }
      show(h.drawn);
      h.frame = requestAnimationFrame(step);
    };
    h.frame = requestAnimationFrame(step);
  };
  useEffect(() => {
    const h = hand.current;
    return () => cancelAnimationFrame(h.frame);
  }, []);

  const angle = (e: PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    return Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2);
  };

  return (
    <div ref={pane} className="gate" data-going={going || undefined}>
      <div className="gate-frost" aria-hidden />
      <button
        type="button"
        className="gate-ring"
        disabled={!ready}
        aria-label={ready ? "Enter. Draw a circle, or press Enter." : "Getting ready"}
        onPointerDown={(e) => {
          const h = hand.current;
          if (h.done) return;
          cancelAnimationFrame(h.frame);
          e.currentTarget.setPointerCapture(e.pointerId);
          h.down = true;
          h.angle = angle(e);
          pane.current!.style.setProperty("--start", `${h.angle - h.drawn * ROUND}rad`);
        }}
        onPointerMove={(e) => {
          const h = hand.current;
          if (!h.down || h.done) return;
          const now = angle(e);
          let by = now - h.angle;
          if (by > Math.PI) by -= ROUND;
          if (by < -Math.PI) by += ROUND;
          h.angle = now;
          h.turn += by;
          // Either way round will do.
          h.drawn = Math.abs(h.turn) / ROUND;
          pane.current!.style.setProperty("--way", h.turn < 0 ? "-1" : "1");
          show(h.drawn);
          if (h.drawn > 0.93) finish();
        }}
        onPointerUp={() => {
          const h = hand.current;
          h.down = false;
          h.turn = 0;
          // A press alone draws it for you.
          if (!h.done) run(h.drawn < 0.02 ? 1 : 0);
        }}
        onPointerCancel={() => {
          hand.current.down = false;
          hand.current.turn = 0;
          run(0);
        }}
        onClick={(e) => e.detail === 0 && run(1)}
      >
        <svg viewBox="-110 -110 220 220" aria-hidden>
          <circle r="100" />
          <circle r="100" pathLength="1" className="gate-drawn" />
          <g className="gate-tip"><circle cx="100" r="7" /></g>
        </svg>
        <span className="gate-says">{ready ? "Draw a circle" : <DotNumber text={`${Math.round(share * 100)}`} height={34} />}</span>
      </button>
      {ready && !full && <p className="gate-note">Your device asks for less motion, so this will be calm. <button type="button" onClick={onMotion}>Show it in full motion</button></p>}
      <Link href={HOME} className="gate-skip">Go straight to the Quran</Link>
    </div>
  );
}
