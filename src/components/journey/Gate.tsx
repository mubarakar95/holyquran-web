"use client";

import Link from "next/link";
import { useState } from "react";
import { HOME } from "@/lib/site";

interface Props {
  share: number;
  full: boolean;
  /** The device is set to reduce motion. */
  quiet: boolean;
  onOpen: () => void;
  /** Goes past the film, where there is a page behind it. */
  onSkip?: () => void;
  onMotion: (full: boolean) => void;
}

/** The way in: the doors of the palace, and a button that opens them. */
export default function Gate({ share, full, quiet, onOpen, onSkip, onMotion }: Props) {
  const ready = share >= 1;
  const [going, setGoing] = useState(false);
  const open = () => {
    if (!ready || going) return;
    setGoing(true);
    onOpen();
  };
  return (
    <div className="gate" data-ready={ready || undefined} data-going={going || undefined} style={{ "--share": share } as React.CSSProperties} onWheel={(e) => e.deltaY > 8 && open()}>
      <div className="gate-in">
        <button type="button" className="gate-open" disabled={!ready} onClick={open}>
          <span>{ready ? "Open the doors" : "Lighting the lamps"}</span>
          <i aria-hidden>
            <svg viewBox="0 0 24 24"><path d="M5 12h13M12.5 6.5 18 12l-5.5 5.5" /></svg>
          </i>
        </button>
        <p>
          {!full ? "Pictures that fade from one to the next." : quiet ? "It moves as you scroll. Your device asks for less." : "A short film that moves as you scroll."}
        </p>
        <div className="gate-more">
          <button type="button" aria-pressed={!full} onClick={() => onMotion(!full)}>{full ? "Less motion" : "Full motion"}</button>
          {onSkip ? <button type="button" onClick={onSkip}>Skip the film</button> : <Link href={HOME}>Go straight to the Quran</Link>}
        </div>
      </div>
    </div>
  );
}
