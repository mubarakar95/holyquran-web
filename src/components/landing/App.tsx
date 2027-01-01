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
const WIDE = ["glass-pages", "glass-surah"];
/** And what goes with it. */
const MORE: [QalamName, string][] = [["globe", `${MANY} languages`], ["download", "Recitations kept offline"]];
const STAYS = 4200;
/** Of how many sheets the edge of one is made. */
const EDGE = 7;
/** Half of the one that opens, in steps of --u: how wide and high it is, how round its corners are, and how thick. */
const [HALF, TALL, ROUND, THICK] = [34, 48.99, 6.1, 1.75];
/** Of how many flat pieces a corner is made, and the spine. */
const [CORNER, SPINE] = [9, 11];
const px = (n: number) => `calc(var(--u) * ${n.toFixed(3)})`;
const peak = (a: number, to: number, wide: number) => Math.exp(-(((a - to) / wide) ** 2));
/** How dark polished metal is that goes this way, and how much it shines. Going right it lies on top, and faces the light. */
const dark = (a: number) => 0.2 - 0.19 * Math.cos(a) + 0.12 * Math.sin(a) ** 2;
const shine = (a: number) => 0.62 * peak(a, 0.62, 0.3) + 0.4 * peak(a, 2.45, 0.26);
/** The light on a piece, which runs over into that of the next, so that none of them is seen by itself. */
const lit = (a: number, b: number, d = dark, w = shine) => Object.fromEntries([["--d", d(a)], ["--d2", d(b)], ["--w", w(a)], ["--w2", w(b)]].map(([k, v]) => [k, (v as number).toFixed(3)]));
/** Round the three free sides of a half, from the hinge and back to it: strips of metal, as broad as the half is thick. `side` is 1 for the right one, whose hinge is at its left, and -1 for the left one. */
const rim = (side: 1 | -1) => {
  // Each point, and which way the outline goes there.
  const corner = (cy: number, from: number) => Array.from({ length: CORNER + 1 }, (_, i) => {
    const a = from + (i / CORNER) * (Math.PI / 2);
    return [HALF - ROUND + Math.cos(a) * ROUND, cy + Math.sin(a) * ROUND, a + Math.PI / 2];
  });
  const way = [[0, 0, 0], ...corner(ROUND, -Math.PI / 2), ...corner(TALL - ROUND, 0), [0, TALL, Math.PI]].map(([x, y, a]) => [side > 0 ? x : HALF - x, y, a]);
  return way.slice(1).map(([x2, y2, b], i) => {
    const [x, y, a] = way[i];
    const long = Math.hypot(x2 - x, y2 - y) + 0.08;
    return <i key={i} className={`duo-metal${long > 20 ? " duo-long" : ""}`} style={{ width: px(long), height: px(THICK), left: px((x + x2 - long) / 2), top: px((y + y2 - THICK) / 2), ...lit(a, b), transform: `translateZ(${px(-THICK / 2)}) rotateZ(${Math.atan2(y2 - y, x2 - x).toFixed(4)}rad) rotateX(90deg)` } as CSSProperties} />;
  });
};
/** The spine: a half round that goes over from one side to the other while it is shut, and lies behind while it is open. */
const spine = Array.from({ length: SPINE }, (_, i) => {
  const [a, b] = [i, i + 1].map((n) => (n / SPINE - 0.5) * Math.PI);
  const at = (q: number) => [-Math.cos(q) * 0.95, Math.sin(q) * THICK];
  const [[x, z], [x2, z2]] = [at(a), at(b)];
  const long = Math.hypot(x2 - x, z2 - z) + 0.14;
  return <i key={i} style={{ width: px(long), left: px(-long / 2), ...lit(a, b, (q) => 0.12 + 0.62 * Math.min(1, Math.abs(q - 0.5) / 1.7) ** 1.2, (q) => 0.6 * peak(q, 0.55, 0.22) + 0.28 * peak(q, -0.75, 0.2)), transform: `translate3d(${px((x + x2) / 2)}, 0, ${px((z + z2) / 2)}) rotateY(${(-Math.atan2(z2 - z, x2 - x)).toFixed(4)}rad)` } as CSSProperties} />;
});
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
      <Image src={`/landing/devices/${name === "duo" ? "open" : name}.webp`} alt="" fill sizes={SIZES[name]} className="device-shell" draggable={false} />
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
              <span className="duo-half duo-right">{rim(1)}<span className="duo-in"><span>{wide}</span></span></span>
              <span className="duo-half duo-left">
                {rim(-1)}
                <span className="duo-in"><span>{wide}</span></span>
                <span className="duo-out">
                  <span className="duo-glass">{near && THEMES.map((t) => <Image key={t} src={`/landing/devices/fold-${t}.webp`} alt="" fill sizes={SIZES.out} className={`in-${t}`} draggable={false} />)}</span>
                </span>
              </span>
              <span className="duo-spine">{spine}</span>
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
