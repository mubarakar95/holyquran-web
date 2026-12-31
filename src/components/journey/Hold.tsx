"use client";

import { forwardRef } from "react";

/** A button to press and hold, which fills with light. To scroll on does the same. How much has been held is told to it as --share. */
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
      <i aria-hidden />
      <span><b>Hold to light it</b> or keep scrolling</span>
    </button>
  );
});
export default Hold;
