import type { CSSProperties } from "react";

/*
 * The ground of a card: a niche with a lobed arch, as in a wall of the palace,
 * with a sunburst that turns in its light. It is drawn, so it is sharp on every
 * screen, and takes the colours of its card.
 */

/** The lines of a sunburst of sixteen points, and the petals round it. */
const AT = (i: number, r: number) => `${(100 + Math.cos((i / 16) * Math.PI * 2) * r).toFixed(1)} ${(100 + Math.sin((i / 16) * Math.PI * 2) * r).toFixed(1)}`;
const LINES = [5, 6, 7].flatMap((k) => Array.from({ length: 16 }, (_, i) => `M${AT(i, 74)}L${AT(i + k, 74)}`)).join("");
const PETALS = Array.from({ length: 16 }, (_, i) => `M${AT(i - 0.5, 76)}Q${AT(i - 0.42, 90)} ${AT(i, 97)}Q${AT(i + 0.42, 90)} ${AT(i + 0.5, 76)}`).join("");
/** Half of the arch, up to its point, and the other half. */
const ARCH = "M8 101V45C8 34 14 33 17 29C19 23 25 24 29 20C32 14 39 16 42 11C44 7 48 6 50 2C52 6 56 7 58 11C61 16 68 14 71 20C75 24 81 23 83 29C86 33 92 34 92 45V101";
/** Two squares, one turned on the other, make the star that the ground is laid with. */
const STAR = "M24 6 29.3 18.7 42 24 29.3 29.3 24 42 18.7 29.3 6 24 18.7 18.7ZM11.3 11.3H36.7V36.7H11.3Z";

/** What all the cards draw with. It is put on the page once. */
export function NicheShapes() {
  return (
    <svg aria-hidden width="0" height="0" className="niche-shapes">
      <defs>
        <symbol id="niche-sun" viewBox="0 0 200 200"><path d={LINES} /><path d={PETALS} /><circle cx="100" cy="100" r="74" /><circle cx="100" cy="100" r="28" /></symbol>
        <pattern id="niche-tiles" width="48" height="48" patternUnits="userSpaceOnUse"><path d={STAR} fill="none" stroke="#f3c67c" strokeWidth="0.8" /></pattern>
      </defs>
    </svg>
  );
}

export default function Niche() {
  return (
    <span aria-hidden className="niche">
      <svg className="niche-wall"><rect width="100%" height="100%" fill="url(#niche-tiles)" /></svg>
      <svg className="niche-sun"><use href="#niche-sun" /></svg>
      <svg className="niche-arch" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path className="niche-front" d={`${ARCH}H101V-1H-1V101Z`} />
        <path d={ARCH} /><path d={ARCH} />
      </svg>
      <span className="niche-lights">{Array.from({ length: 7 }, (_, i) => <i key={i} style={{ "--i": i, left: `${14 + ((i * 41) % 73)}%` } as CSSProperties} />)}</span>
    </span>
  );
}
