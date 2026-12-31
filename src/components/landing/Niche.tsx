import type { CSSProperties } from "react";

/*
 * The ground of a card: a niche with a lobed arch, as in a wall of the palace,
 * and arch within arch behind it, each deeper and nearer to the light. It is
 * drawn, so it is sharp on every screen, and takes the colours of its card.
 */

/** Half of the arch, up to its point, and the other half. */
const ARCH = "M8 101V45C8 34 14 33 17 29C19 23 25 24 29 20C32 14 39 16 42 11C44 7 48 6 50 2C52 6 56 7 58 11C61 16 68 14 71 20C75 24 81 23 83 29C86 33 92 34 92 45V101";
/** Two squares, one turned on the other, make the star that the ground is laid with. */
const STAR = "M24 6 29.3 18.7 42 24 29.3 29.3 24 42 18.7 29.3 6 24 18.7 18.7ZM11.3 11.3H36.7V36.7H11.3Z";

/** What all the cards draw with. It is put on the page once. */
export function NicheShapes() {
  return (
    <svg aria-hidden width="0" height="0" className="niche-shapes">
      <defs>
        {/* A twig with leaves on both its sides, as is carved on the posts of an arch. */}
        <pattern id="niche-vine" width="26" height="52" patternUnits="userSpaceOnUse">
          <path d="M13 0C3 9 3 17 13 26S23 43 13 52M8 13C2 12 0 7 1 2C7 3 9 7 8 13ZM18 39C24 38 26 33 25 28C19 29 17 33 18 39ZM10 21C15 19 20 20 23 24C18 27 13 26 10 21ZM16 47C11 45 6 46 3 50C8 53 13 52 16 47Z" fill="none" stroke="#f3c67c" strokeWidth="1" />
        </pattern>
        <pattern id="niche-tiles" width="48" height="48" patternUnits="userSpaceOnUse"><path d={STAR} fill="none" stroke="#f3c67c" strokeWidth="0.8" /></pattern>
      </defs>
    </svg>
  );
}

export default function Niche() {
  return (
    <span aria-hidden className="niche">
      <svg className="niche-wall"><rect width="100%" height="100%" fill="url(#niche-tiles)" /></svg>
      <span className="niche-deep">
        {[0, 1, 2, 3, 4].map((i) => (
          <svg key={i} viewBox="0 0 100 100" preserveAspectRatio="none" style={{ "--i": i } as CSSProperties}><path d={ARCH} /></svg>
        ))}
      </span>
      {[0, 1].map((i) => <svg key={i} className="niche-vine"><rect width="100%" height="100%" fill="url(#niche-vine)" /></svg>)}
      <svg className="niche-arch" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path className="niche-front" d={`${ARCH}H101V-1H-1V101Z`} />
        <path d={ARCH} /><path d={ARCH} />
      </svg>
      <span className="niche-lights">{Array.from({ length: 7 }, (_, i) => <i key={i} style={{ "--i": i, left: `${14 + ((i * 41) % 73)}%` } as CSSProperties} />)}</span>
    </span>
  );
}
