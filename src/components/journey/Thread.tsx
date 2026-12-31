"use client";

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { STATIONS } from "./film/time";

const LAST = STATIONS.length - 1;

interface Props {
  part: number;
  /** What it leads to, where that is not the city. */
  to?: string;
  onSeek: (share: number) => void;
}

/**
 * How far you have come, on the middle piece of the bar, as on the page that
 * comes after the film: the part that you are in, and a star for each. It opens
 * into the names of them all. How far along it is told to it as --t, and what
 * is pressed on it is gone to.
 */
const Thread = forwardRef<HTMLElement, Props>(function Thread({ part, to, onSeek }, ref) {
  const mid = useRef<HTMLElement>(null);
  useImperativeHandle(ref, () => mid.current!);
  const [asked, setAsked] = useState(false);
  const name = (i: number) => (i === LAST && to ? to : STATIONS[i].name);

  // The glass is as wide as what it holds.
  useLayoutEffect(() => {
    const el = mid.current!;
    const fit = () => el.style.setProperty("--w", `${(el.children[asked ? 0 : 1] as HTMLElement).offsetWidth}px`);
    fit();
    document.fonts.ready.then(fit);
    // It is not there to be measured until the way in is open.
    const seen = new ResizeObserver(fit);
    for (const one of [el.children[0], el.children[1]]) seen.observe(one);
    return () => seen.disconnect();
  }, [asked, part]);

  return (
    <nav
      ref={mid}
      aria-label="The journey"
      className="bar-glass bar-mid film-mid"
      data-told={!asked || undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && setAsked(true)}
      onPointerLeave={() => setAsked(false)}
      onFocus={(e) => (e.target as HTMLElement).matches(":focus-visible") && setAsked(true)}
      // Pressing it lets go of it, while the mouse is still over it.
      onBlur={(e) => e.currentTarget.matches(":hover") || setAsked(false)}
    >
      <span aria-hidden className="bar-places film-names">
        <i className="bar-light" />
        {STATIONS.map((s, i) => <span key={s.name} data-now={i === part || undefined} onClick={() => onSeek(i / LAST)}>{name(i)}</span>)}
      </span>
      <span aria-hidden className="bar-here">
        <b key={part}>{name(part)}</b>
        <span className="bar-ticks film-ticks">
          <i className="film-line" />
          {STATIONS.map((s, i) => <i key={s.name} style={{ "--at": i / LAST } as CSSProperties} data-past={i <= part || undefined} />)}
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={1000}
        defaultValue={0}
        aria-label="Go to a part of the journey"
        aria-valuetext={name(part)}
        // The last star is the end itself, and not just short of it.
        onChange={(e) => onSeek(+e.target.value > 980 ? 1 : +e.target.value / 1000)}
        // One who has pressed it goes on with the keys of the journey, and not with its own.
        onPointerUp={(e) => e.currentTarget.blur()}
      />
    </nav>
  );
});
export default Thread;
