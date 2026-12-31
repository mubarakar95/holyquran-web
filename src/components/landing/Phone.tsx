import Image from "next/image";
import type { CSSProperties } from "react";

/** What it shows, in public/landing/devices, one picture for each theme: a page of the mushaf first, as the one that lies open beside it. */
export const SCREENS = ["front-mushaf", "front-words", "front-lessons"];
const THEMES = ["light", "creme", "dark"];
const SIZES = "(min-width: 1024px) 20vw, 42vw";

/** The phone of the last part of the page, afloat beside the mushaf and as high as it. */
export default function Phone({ at }: { at: number }) {
  return (
    <div aria-hidden className="beside">
      <span className="beside-shade" />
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
    </div>
  );
}
