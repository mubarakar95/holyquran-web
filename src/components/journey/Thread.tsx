"use client";

import { forwardRef, type CSSProperties } from "react";
import { STATIONS } from "./film/time";

const LAST = STATIONS.length - 1;
const TWELFTH = Math.PI / 6;
/** The same rosette that ends an ayah in the mushaf, and that drifts by in the film. */
const ROSETTE = `M10 0${Array.from({ length: 12 }, (_, i) => {
  const at = (r: number, a: number) => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  return `Q${at(13, (i + 0.5) * TWELFTH)} ${at(10, (i + 1) * TWELFTH)}`;
}).join("")}Z`;

interface Props {
  part: number;
  open: boolean;
  /** What it leads to, where that is not the city. */
  to?: string;
  onSeek: (share: number) => void;
}

/**
 * How far you have come: a gold thread with a rosette on it for each part. How
 * much of it is wound is told to it as --t. The rosettes stay where they are,
 * so that what you press stays under the pointer.
 */
const Thread = forwardRef<HTMLElement, Props>(function Thread({ part, open, to, onSeek }, ref) {
  return (
    <nav ref={ref} aria-label="The journey" className="journey-thread">
      <span aria-hidden>
        <i className="thread" />
        <i className="thread thread-wound" />
        <em />
        {STATIONS.map((s, i) => (
          <span key={s.name} className="knot" style={{ "--at": i / LAST } as CSSProperties} data-is={!open || i > part ? undefined : i === part ? "now" : "past"}>
            <svg viewBox="-13 -13 26 26">
              <path d={ROSETTE} />
              <circle r="7.6" />
              <text y="4.2" className="arabic">{(i + 1).toLocaleString("ar-EG")}</text>
            </svg>
            <b>{i === LAST && to ? to : s.name}</b>
          </span>
        ))}
      </span>
      <input
        type="range"
        min={0}
        max={1000}
        defaultValue={0}
        aria-label="Go to a part of the journey"
        aria-valuetext={STATIONS[part].name}
        // The last rosette is the city itself, and not just short of it.
        onChange={(e) => onSeek(+e.target.value > 980 ? 1 : +e.target.value / 1000)}
        // One who has pressed it goes on with the keys of the journey, and not with its own.
        onPointerUp={(e) => e.currentTarget.blur()}
      />
    </nav>
  );
});
export default Thread;
