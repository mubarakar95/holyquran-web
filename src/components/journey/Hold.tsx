"use client";

import { forwardRef } from "react";

/** A ring to press and hold. To scroll on does the same. How much has been held is told to it as --share. */
const Hold = forwardRef<HTMLButtonElement, { on: boolean; onDown: (down: boolean) => void }>(function Hold({ on, onDown }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className="hold"
      data-on={on || undefined}
      inert={!on}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onDown(true);
      }}
      onPointerUp={() => onDown(false)}
      onPointerCancel={() => onDown(false)}
      onLostPointerCapture={() => onDown(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        onDown(true);
      }}
      onKeyUp={() => onDown(false)}
      onBlur={() => onDown(false)}
      // Something that can only press, and not hold, is let through.
      onClick={(e) => e.detail === 0 && onDown(true)}
    >
      <svg viewBox="-60 -60 120 120" aria-hidden>
        <circle r="50" />
        <circle r="50" pathLength="1" className="hold-share" />
        <path d="M-15-15H15V15H-15ZM0-21.2 21.2 0 0 21.2-21.2 0Z" />
      </svg>
      <span><b>Press and hold</b> or keep scrolling</span>
    </button>
  );
});
export default Hold;
