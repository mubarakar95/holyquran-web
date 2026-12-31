import type { CSSProperties, ReactNode } from "react";

/** Letters that come one after another. `at` is how many come before them, of `of` in all. */
export function Letters({ text, at = 0, of = [...text].length }: { text: string; at?: number; of?: number }) {
  let i = at;
  return (
    <>
      <span className="sr-only">{text} </span>
      <span aria-hidden className="letters">
        {text.split(" ").map((word, w) => {
          const own = [...word].map((c) => <i key={i} style={{ "--i": i++, "--n": of } as CSSProperties}>{c}</i>);
          return <span key={w}>{own}</span>;
        })}
      </span>
    </>
  );
}

interface Props {
  from: number;
  to: number;
  at: string;
  /** Whether they are over the city, which has a lettering of its own. */
  own?: boolean;
  /** Whether they are over the clouds, where the ink is that of the theme. */
  ink?: boolean;
  children: ReactNode;
}

/** Words over the film, from one moment of it to another. */
export default function Words({ from, to, at, own, ink, children }: Props) {
  return <section className={`film-say film-say-${at}`} data-from={from} data-to={to} data-pale={!own || undefined} data-ink={ink || undefined}>{children}</section>;
}

/** A small word with a great one hung from it. */
export function Pair({ first, then, swap, as: As = "h2" }: { first: string; then: string; swap?: boolean; as?: "h1" | "h2" }) {
  const [a, b] = [[...first].length, [...then].length];
  return (
    <As className="pair" data-swap={swap || undefined}>
      <span className={swap ? "great" : "little"}><Letters text={first} of={a + b} /></span>
      <span className={swap ? "little" : "great"}><Letters text={then} at={a} of={a + b} /></span>
    </As>
  );
}
