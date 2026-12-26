"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { HOME } from "@/lib/site";

const ROUND = Math.PI * 2;

interface Props {
  share: number;
  full: boolean;
  /** The device is set to reduce motion. */
  quiet: boolean;
  onOpen: () => void;
  /** Goes past the film, where there is a page behind it. */
  onSkip?: () => void;
  onMotion: (full: boolean) => void;
  /** A finger on the glass, from one place in the window to the next. */
  onWipe: (x0: number, y0: number, x1: number, y1: number) => void;
}

/** The way in: a misted window, that a circle is drawn on. */
export default function Gate({ share, full, quiet, onOpen, onSkip, onMotion, onWipe }: Props) {
  const ready = share >= 1;
  const pane = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLButtonElement>(null);
  const [going, setGoing] = useState(false);
  const hand = useRef({ angle: 0, turn: 0, drawn: 0, start: -Math.PI / 2, x: 0, y: 0, down: false, done: false, frame: 0 });

  const show = (drawn: number) => pane.current!.style.setProperty("--drawn", Math.min(1, drawn).toFixed(4));
  const finish = () => {
    const h = hand.current;
    if (h.done) return;
    h.done = true;
    cancelAnimationFrame(h.frame);
    show(1);
    setGoing(true);
    onOpen();
  };
  /** Draws what is left by itself, or lets go of what was not finished. */
  const run = (to: 0 | 1) => {
    const h = hand.current;
    cancelAnimationFrame(h.frame);
    const box = ring.current!.getBoundingClientRect();
    const r = (box.width / 2) * 0.91;
    const spot = (drawn: number) => [box.left + box.width / 2 + Math.cos(h.start + drawn * ROUND) * r, box.top + box.height / 2 + Math.sin(h.start + drawn * ROUND) * r] as const;
    let before = performance.now();
    const step = (now: number) => {
      const past = Math.min(0.05, (now - before) / 1000);
      before = now;
      const was = h.drawn;
      h.drawn = Math.min(1, Math.max(0, h.drawn + past * (to ? 1.15 : -2.6)));
      if (to) onWipe(...spot(was), ...spot(h.drawn));
      show(h.drawn);
      if (h.drawn === to) return to ? finish() : undefined;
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
  const lift = () => {
    const h = hand.current;
    if (!h.down) return;
    h.down = false;
    h.turn = 0;
    // A press alone draws it for you, and so does most of a circle.
    if (!h.done) run(h.drawn < 0.03 || h.drawn > 0.6 ? 1 : 0);
  };

  return (
    <div ref={pane} className="gate" data-going={going || undefined}>
      <button
        ref={ring}
        type="button"
        className="gate-ring"
        disabled={!ready}
        aria-label={ready ? "Enter. Draw a circle, or press Enter." : "Getting ready"}
        onPointerDown={(e) => {
          const h = hand.current;
          if (h.done) return;
          cancelAnimationFrame(h.frame);
          e.currentTarget.setPointerCapture(e.pointerId);
          Object.assign(h, { down: true, turn: 0, drawn: 0, angle: angle(e), start: angle(e), x: e.clientX, y: e.clientY });
          pane.current!.style.setProperty("--start", `${h.start}rad`);
          pane.current!.style.setProperty("--way", "1");
          show(0);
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
          onWipe(h.x, h.y, e.clientX, e.clientY);
          [h.x, h.y] = [e.clientX, e.clientY];
          // Either way round will do.
          h.drawn = Math.abs(h.turn) / ROUND;
          pane.current!.style.setProperty("--way", h.turn < 0 ? "-1" : "1");
          show(h.drawn);
          if (h.drawn > 0.93) finish();
        }}
        onPointerUp={lift}
        onPointerCancel={lift}
        onLostPointerCapture={lift}
        onClick={(e) => e.detail === 0 && run(1)}
      >
        <svg viewBox="-110 -110 220 220" aria-hidden>
          <circle r="100" />
          <circle r="100" pathLength="1" className="gate-drawn" />
          <g className="gate-tip"><circle cx="100" r="7" /></g>
        </svg>
        <span className="gate-says">{ready ? "Draw a circle" : <DotNumber text={`${Math.round(share * 100)}`} height={34} />}</span>
      </button>
      <div className="gate-foot">
        <div role="group" aria-label="How much it moves" className="gate-motion glass">
          {[true, false].map((one) => (
            <button key={`${one}`} type="button" aria-pressed={full === one} onClick={() => onMotion(one)}>{one ? "Full motion" : "Calm"}</button>
          ))}
        </div>
        <p>{!full ? "Pictures that fade from one to the next." : quiet ? "It moves as you scroll. Your device asks for less, which is Calm." : "The film moves as you scroll."}</p>
        {onSkip ? <button type="button" onClick={onSkip}>Skip the film</button> : <Link href={HOME}>Go straight to the Quran</Link>}
      </div>
    </div>
  );
}
