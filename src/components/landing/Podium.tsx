import Image from "next/image";
import type { CSSProperties } from "react";

/** What it shows, in public/landing/devices, one picture for each theme: a page of the mushaf first, as the one that lies open beside it. */
export const SCREENS = ["front-mushaf", "front-words", "front-lessons"];
const THEMES = ["light", "creme", "dark"];
const HOURS = ["day", "night"];
/** The picture of the stand is wider than the window is high. */
const WHOLE = "(min-width: 1024px) 1500px, 100vw";
const SIZES = "(min-width: 1024px) 20vw, 42vw";

/** The phone beside the mushaf, in the gold holder of a marble stand among roses: tools/palace/stand.mjs makes its two pictures. */
export default function Podium({ at }: { at: number }) {
  return (
    <div aria-hidden className="podium">
      {HOURS.map((t) => <Image key={t} src={`/landing/palace/stand-${t}.webp`} alt="" fill sizes={WHOLE} className={`by-${t}`} draggable={false} />)}
      <span className="beside">
        <span className="device-body">
          {Array.from({ length: 7 }, (_, i) => <i key={i} className="device-edge" style={{ "--i": i / 6 } as CSSProperties} />)}
          <span className="phone-front">
            {SCREENS.map((s, i) => (
              <span key={s} className="device-screen" data-on={i === at || undefined}>
                {THEMES.map((t) => <Image key={t} src={`/landing/devices/${s}-${t}.webp`} alt="" fill sizes={SIZES} className={`in-${t}`} draggable={false} />)}
              </span>
            ))}
            <Image src="/landing/devices/front.webp" alt="" fill sizes={SIZES} className="device-shell" draggable={false} />
          </span>
        </span>
      </span>
      {/* The lip of its holder is in front of it. */}
      {HOURS.map((t) => <Image key={t} src={`/landing/palace/holder-${t}.webp`} alt="" fill sizes={WHOLE} className={`by-${t}`} draggable={false} />)}
    </div>
  );
}
