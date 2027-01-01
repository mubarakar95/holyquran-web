import { SMALL } from "./palace/care";

/**
 * What a scene looks like until it is drawn, and where it cannot be. It is the
 * same file that the scene is then made of, so it is as sharp as that, and is
 * fetched only once. The hour that the theme hides is never loaded.
 */
export default function Still({ of, first = false }: { of: Record<string, string> | string; first?: boolean }) {
  const hours = typeof of === "string" ? { "": of } : of;
  return Object.entries(hours).map(([hour, file]) => (
    <picture key={file}>
      <source media={SMALL} srcSet={`/landing/${file}-small.webp`} />
      <img src={`/landing/${file}.webp`} alt="" loading="lazy" decoding="async" fetchPriority={first ? "high" : "auto"} draggable={false} className={`front-still ${hour && `by-${hour}`}`} />
    </picture>
  ));
}
