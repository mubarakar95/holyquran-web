"use client";

import type { ReactNode } from "react";
import { IconButton } from "@/components/glass/kit";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { TOTAL_PAGES } from "@/lib/types";

interface Props {
  page: number;
  last: number;
  onTurn: (page: number) => void;
  onNext: () => void;
  onPrevious: () => void;
  twoPages: boolean;
  onTwoPages: () => void;
  words: boolean;
  onWords: () => void;
  swipe: boolean;
  onSwipe: () => void;
  translation: boolean;
  onTranslation: () => void;
  reciting: boolean;
  onRecite: () => void;
  whole: boolean;
  onWhole: () => void;
  onSettings: () => void;
  /** The keys, which open beside their own button. */
  children: ReactNode;
}

/** What the mushaf can do, down the right of it, or beneath it on a small screen. */
export default function Tools(p: Props) {
  return (
    <aside className="mushaf-tools glass" aria-label="Mushaf tools">
      <input
        key={p.page}
        className="page-field"
        aria-label="Go to page"
        title={`Go to a page, 1 to ${TOTAL_PAGES}`}
        inputMode="numeric"
        maxLength={3}
        defaultValue={p.page}
        onFocus={(e) => e.target.select()}
        onBlur={(e) => {
          e.target.value = `${p.page}`;
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== "Escape") return;
          const to = +e.currentTarget.value;
          e.currentTarget.blur();
          if (e.key === "Enter" && to >= 1 && to <= TOTAL_PAGES) p.onTurn(to);
        }}
      />
      <span className="flex">
        <IconButton icon="chevronLeft" size={19} label="Next page" disabled={p.last >= TOTAL_PAGES} onClick={p.onNext} />
        <IconButton icon="chevronRight" size={19} label="Previous page" disabled={p.page <= 1} onClick={p.onPrevious} />
      </span>
      <hr />
      <Tool label="Two pages" className="for-two" on={p.twoPages && !p.swipe} onClick={() => (p.swipe ? p.onSwipe() : null, p.twoPages ? null : p.onTwoPages())}>
        <path d="M12 6v13M12 6C9.2 4.4 6.2 4.2 3 5v13c3.2-.8 6.2-.6 9 1 2.8-1.6 5.8-1.8 9-1V5c-3.2-.8-6.2-.6-9 1Z" />
      </Tool>
      <Tool label="One page beside its meaning" on={!p.twoPages && !p.swipe} onClick={() => (p.swipe ? p.onSwipe() : null, p.twoPages ? p.onTwoPages() : null)}>
        <path d="M11 4.5H3.5v15H11zM14.5 7h6M14.5 12h6M14.5 17h3.5" />
      </Tool>
      <Toggle icon="swipe" label="Ayah by ayah" on={p.swipe} onClick={p.onSwipe} />
      <hr />
      <Toggle icon="mic" label={p.reciting ? "Stop checking the recitation" : "Recite, and have each word checked"} on={p.reciting} onClick={p.onRecite} />
      <Toggle icon="text" label="Word by word" on={p.words} onClick={p.onWords} />
      <Toggle icon="translate" label="Translation on the page" on={p.translation} onClick={p.onTranslation} />
      <span className="flex-1" />
      <Tool label={p.whole ? "Leave the full window (F)" : "Fill the window (F)"} on={p.whole} onClick={p.onWhole}>
        <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
      </Tool>
      {p.children}
      <IconButton icon="tune" className="for-settings" label="Mushaf settings" onClick={p.onSettings} />
    </aside>
  );
}

function Toggle({ icon, label, on, onClick }: { icon: QalamName; label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`icon-btn ${on ? "on" : ""}`} aria-pressed={on} aria-label={label} title={label} onClick={onClick}>
      <Qalam name={icon} size={21} nuqta="var(--mid)" />
    </button>
  );
}

function Tool({ label, className = "", on, onClick, children }: { label: string; className?: string; on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`icon-btn ${className} ${on ? "on" : ""}`} aria-pressed={on} aria-label={label} title={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </button>
  );
}
