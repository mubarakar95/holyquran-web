const ROWS = 7;
export const SHAPES: Record<string, string[]> = {
  "0": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "..##.", ".#...", "#....", "#####"],
  "3": [".###.", "#...#", "....#", "..##.", "....#", "#...#", ".###."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", "..#..", ".#...", ".#..."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  ",": ["..", "..", "..", "..", "..", ".#", "#."],
  "%": ["##..#", "##..#", "...#.", "..#..", ".#...", "#..##", "#..##"],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
};

/** A figure set in dots, which gather when it appears or changes. Knows digits and , % / only. */
export default function DotNumber({ text, height = 30 }: { text: string; height?: number }) {
  const dots: [number, number][] = [];
  let left = 0;
  for (const c of text) {
    const glyph = SHAPES[c];
    glyph.forEach((row, y) => [...row].forEach((on, x) => on === "#" && dots.push([left + x, y])));
    left += glyph[0].length + 1;
  }
  const columns = left - 1;
  return (
    <svg
      key={text}
      role="img"
      aria-label={text}
      viewBox={`0 0 ${columns} ${ROWS}`}
      height={height}
      width={(columns * height) / ROWS}
      className="dot-number"
    >
      {dots.map(([x, y]) => (
        <circle
          key={`${x},${y}`}
          cx={x + 0.5}
          cy={y + 0.5}
          r={0.42}
          // Each dot waits its turn, across and a little at random.
          style={{ animationDelay: `${Math.round((460 * x) / columns + 18 * ((x * 7 + y * 13) % 10))}ms` }}
        />
      ))}
    </svg>
  );
}
