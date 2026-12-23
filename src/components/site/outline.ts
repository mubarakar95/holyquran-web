const RADIUS = 34;
const FILLET = 18;

/** The outline of the stage, joined by soft corners to the row at `tongue` and the place at `tab`. */
export function outline(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  tongue: { x: number; a: number; b: number } | null,
  tab: { y: number; a: number; b: number } | null,
) {
  let r = RADIUS;
  let up = "";
  if (tab) {
    const beside = Math.max(0, tab.a - x0);
    const f = Math.min(FILLET, beside / 2);
    const t = 22;
    r = Math.min(r, beside - f);
    up = `H${tab.a - f}a${f} ${f} 0 0 0 ${f} ${-f}V${tab.y + t}a${t} ${t} 0 0 1 ${t} ${-t}H${tab.b - t}a${t} ${t} 0 0 1 ${t} ${t}V${y0 - FILLET}a${FILLET} ${FILLET} 0 0 0 ${FILLET} ${FILLET}`;
  }
  const R = RADIUS;
  const right = `${up}H${x1 - R}a${R} ${R} 0 0 1 ${R} ${R}V${y1 - R}a${R} ${R} 0 0 1 ${-R} ${R}`;
  if (!tongue) return `M${x0 + r} ${y0}${right}H${x0 + R}a${R} ${R} 0 0 1 ${-R} ${-R}V${y0 + r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
  const { x, a, b } = tongue;
  // Near a corner of the stage there is less room for both curves.
  const [above, below] = [Math.max(0, a - y0), Math.max(0, y1 - b)];
  const [f1, f2] = [Math.min(FILLET, above / 2), Math.min(FILLET, below / 2)];
  const [r1, r2] = [Math.min(r, above - f1), Math.min(R, below - f2)];
  const t = Math.min(23, (b - a) / 2);
  return [
    `M${x0 + r1} ${y0}${right}`,
    `H${x0 + r2}a${r2} ${r2} 0 0 1 ${-r2} ${-r2}V${b + f2}a${f2} ${f2} 0 0 0 ${-f2} ${-f2}`,
    `H${x + t}a${t} ${t} 0 0 1 ${-t} ${-t}V${a + t}a${t} ${t} 0 0 1 ${t} ${-t}`,
    `H${x0 - f1}a${f1} ${f1} 0 0 0 ${f1} ${-f1}V${y0 + r1}a${r1} ${r1} 0 0 1 ${r1} ${-r1}Z`,
  ].join("");
}
