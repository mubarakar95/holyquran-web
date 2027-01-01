import Image from "next/image";
import type { CSSProperties, Ref } from "react";

/** What it shows, in public/landing/devices, one picture for each theme: a page of the mushaf first, as the one that lies open beside it. */
export const SCREENS = ["front-mushaf", "front-words", "front-lessons"];
const THEMES = ["light", "creme", "dark"];
const SIZES = "(min-width: 1024px) 20vw, 42vw";

/** The phone beside the mushaf, over a carved stand like its own: tools/palace/podium.mjs cuts that out of the same picture. */
export default function Podium({ at, ref }: { at: number; ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} aria-hidden className="podium">
      <span className="podium-shade" />
      <span className="podium-stone">
        {["day", "night"].map((t) => <Image key={t} src={`/landing/palace/podium-${t}.webp`} alt="" fill sizes="(min-width: 1024px) 30vw, 50vw" className={`by-${t}`} draggable={false} />)}
      </span>
      <span className="podium-light" />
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
    </div>
  );
}
