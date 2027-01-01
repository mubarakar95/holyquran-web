"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { MANY } from "@/lib/languages";
import { RECITERS } from "@/lib/types";
import Download from "./Download";
import Petals from "./Petals";
import { useInside, useNear } from "./palace/useScene";

const THEMES = ["light", "creme", "dark"];
/** What the phone shows, one after another, and what is said of it. */
const SCREENS: { of: string; icon: QalamName; name: string }[] = [
  { of: "front-mushaf", icon: "mic", name: "Recite, and be checked" },
  { of: "front-lessons", icon: "ornament", name: "Today’s lessons" },
  { of: "front-words", icon: "headphones", name: `${RECITERS.length} reciters` },
];
/** What the one that opens shows, as wide as a mushaf is. */
const WIDE = ["duo-pages", "duo-surah"];
/** And what goes with it. */
const MORE: [QalamName, string][] = [["globe", `${MANY} languages`], ["download", "Recitations kept offline"]];
const STAYS = 4200;
/** Of how many sheets the edge of one is made. */
const EDGE = 9;
const SIZES = { out: "(min-width: 1024px) 23vw, 46vw", front: "(min-width: 1024px) 20vw, 42vw", duo: "(min-width: 1024px) 46vw, 92vw" };

/** The garden gate. The app stands in it, on a phone and on one that opens like a book, to be taken along: tools/palace/bake-devices.mjs makes them. */
export default function App({ full, shown }: { full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const near = useNear(root);
  const inside = useInside(root, 0.05);
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!inside || !full || !shown) return;
    const next = setInterval(() => document.hidden || setAt((n) => n + 1), STAYS);
    return () => clearInterval(next);
  }, [inside, full, shown]);
  // They lean a little after the mouse.
  useEffect(() => {
    if (!inside || !full) return;
    const lean = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      stage.current!.style.setProperty("--mx", ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
      stage.current!.style.setProperty("--my", ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
    };
    window.addEventListener("pointermove", lean, { passive: true });
    return () => window.removeEventListener("pointermove", lean);
  }, [inside, full]);

  /** What one shows, and over that its picture, in which the glass is left out. */
  const face = (name: "front" | "duo", of: string[] = [], on = 0) => near && (
    <>
      {of.map((s, i) => (
        <span key={s} className="device-screen" data-on={i === on || undefined}>
          {THEMES.map((t) => <Image key={t} src={`/landing/devices/${s}-${t}.webp`} alt="" fill sizes={SIZES[name]} className={`in-${t}`} draggable={false} />)}
        </span>
      ))}
      <Image src={`/landing/devices/${name}.webp`} alt="" fill sizes={SIZES[name]} className="device-shell" draggable={false} />
    </>
  );
  /** The metal between its two sides, seen while it turns. */
  const edge = Array.from({ length: EDGE }, (_, i) => <i key={i} className="device-edge" style={{ "--i": i / (EDGE - 1) } as CSSProperties} />);
  const wide = face("duo", WIDE, Math.floor(at / 2) % WIDE.length);
  const screen = SCREENS[at % SCREENS.length];

  return (
    <section ref={root} className="scene scene-app" data-place="garden" data-track>
      <div className="scene-view">
        <div className="app-ground">
          {["day", "night"].map((t) => <Image key={t} src={`/landing/garden-${t}.webp`} alt="" fill sizes="(min-width: 1024px) 130vw, 180vh" loading={near ? "eager" : "lazy"} className={`by-${t}`} draggable={false} />)}
        </div>
        {full && <Petals />}

        <div ref={stage} aria-hidden className="devices">
          {/* It comes shut, with a surah on its outer screen, and is opened like a book. */}
          <span className="device device-duo">
            <span className="device-body">
              <span className="duo-half duo-right">{edge}<i className="duo-wall" /><span className="duo-in"><span>{wide}</span></span></span>
              <span className="duo-half duo-left">
                {edge}
                <i className="duo-wall" />
                <span className="duo-in"><span>{wide}</span></span>
                <span className="duo-out">
                  <span className="duo-glass">{near && THEMES.map((t) => <Image key={t} src={`/landing/devices/fold-${t}.webp`} alt="" fill sizes={SIZES.out} className={`in-${t}`} draggable={false} />)}</span>
                </span>
              </span>
              <i className="duo-hinge" />
            </span>
          </span>
          <span className="device device-phone">
            <span className="device-body">
              {edge}
              <span className="phone-front">{face("front", SCREENS.map((s) => s.of), at % SCREENS.length)}</span>
            </span>
          </span>
          <span key={screen.of} className="app-tag"><i><Qalam name={screen.icon} size={20} /></i>{screen.name}</span>
          {MORE.map(([icon, name], i) => <span key={name} className={`app-tag app-tag-${i}`}><i><Qalam name={icon} size={20} /></i>{name}</span>)}
        </div>

        <div className="say app-say" inert={!inside}>
          <h2>Take it <br />with you.</h2>
          <p>The mushaf, your hifz and every recitation, in your pocket. Free, and no account needed to read or listen.</p>
          <Download />
        </div>
      </div>
    </section>
  );
}
