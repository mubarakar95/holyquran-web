"use client";

import { useEffect, useRef, useState } from "react";

const SECONDS = 2.1;

/** A light to hold until all the others have come back. */
export default function Hold({ full, done, onHold, onDone }: { full: boolean; done: boolean; onHold: (share: number) => void; onDone: () => void }) {
  const ring = useRef<HTMLButtonElement>(null);
  const [down, setDown] = useState(false);
  const share = useRef(0);

  useEffect(() => {
    if (done || (!down && !share.current)) return;
    let [frame, before] = [0, performance.now()];
    const step = (now: number) => {
      const past = Math.min(0.1, (now - before) / 1000);
      before = now;
      share.current = Math.min(1, Math.max(0, share.current + (down ? past / (full ? SECONDS : 0.6) : -past / 0.8)));
      ring.current?.style.setProperty("--share", share.current.toFixed(3));
      onHold(share.current);
      if (share.current >= 1) return onDone();
      if (down || share.current > 0) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [down, done, full, onHold, onDone]);

  return (
    <button
      ref={ring}
      type="button"
      className="hold"
      data-down={down || undefined}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDown(true);
      }}
      onPointerUp={() => setDown(false)}
      onPointerCancel={() => setDown(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        setDown(true);
      }}
      onKeyUp={() => setDown(false)}
      onBlur={() => setDown(false)}
      // Something that can only press, and not hold, is let through.
      onClick={(e) => e.detail === 0 && setDown(true)}
    >
      <svg viewBox="-60 -60 120 120" aria-hidden>
        <circle r="52" />
        <circle r="52" pathLength="1" className="hold-share" />
        <path d="M-15-15H15V15H-15ZM0-21.2 21.2 0 0 21.2-21.2 0Z" />
      </svg>
      <span>Hold to bring it back</span>
    </button>
  );
}
