import type { CSSProperties } from "react";

/** Petals from the roses of the garden, that come down by the page. */
export default function Petals() {
  return <div aria-hidden className="app-petals">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--i": i, left: `${(i * 37) % 100}%` } as CSSProperties} />)}</div>;
}
