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
  /** Pale words are for where it is dark, whatever the light of the site. */
  pale?: boolean;
  children: ReactNode;
}

/** Words over the film, from one moment of it to another. */
export default function Words({ from, to, at, pale, children }: Props) {
  return <section className={`say say-${at}`} data-from={from} data-to={to} data-pale={pale || undefined}>{children}</section>;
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
