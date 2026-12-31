"use client";

import { useEffect, useRef, useState } from "react";
import { cut, letters, type Letters as State } from "./solid/letters";
import Stage from "./solid/Stage";

interface Props {
  words: { arabic: string; ml: string | null }[];
  ayah: { en: string; ml: string; key: string };
  full: boolean;
}

/** How long each word has. */
const STAYS = 2400;

/** An ayah standing on the wall of the garden. Its words come forward one after another, each with its meaning. */
export default function Letters({ words, ayah, full }: Props) {
  const [at, setAt] = useState(0);
  const place = useRef<HTMLDivElement>(null);
  const state = useRef<State>({ words: [], on: at, lifts: words.map(() => 0) });

  useEffect(() => {
    state.current.on = at;
    if (!full) state.current.lifts = words.map((_, i) => +(i === at));
    place.current!.querySelector("canvas")!.dispatchEvent(new Event("redraw"));
  }, [at, full, words]);

  useEffect(() => {
    if (!full) return;
    let next = 0;
    const seen = new IntersectionObserver(([e]) => {
      clearInterval(next);
      if (e.isIntersecting) next = window.setInterval(() => document.hidden || setAt((n) => (n + 1) % words.length), STAYS);
    }, { threshold: 0.5 });
    seen.observe(place.current!);
    return () => {
      seen.disconnect();
      clearInterval(next);
    };
  }, [full, words]);

  useEffect(() => {
    let gone = false;
    const line = place.current!.querySelector<HTMLElement>(".arabic")!;
    const family = getComputedStyle(line).fontFamily;
    document.fonts
      .load(`100px ${family}`, words.map((w) => w.arabic).join(" "))
      .catch(() => [])
      .then(() => {
        if (gone) return;
        state.current.words = words.map((w) => cut(w.arabic, family));
        place.current!.querySelector("canvas")!.dispatchEvent(new Event("redraw"));
      });
    return () => {
      gone = true;
    };
  }, [words]);

  return (
    <div className="stones" ref={place}>
      <div className="stones-view">
        <Stage scene={letters} state={state} full={full} sharp={2} />
        <p lang="ar" dir="rtl" className="arabic">
          {words.map((w, i) => <span key={i} data-on={i === at || undefined}>{w.arabic} </span>)}
        </p>
      </div>
      <div className="stones-said glass-card">
        <p key={at} lang="ml" className="words-meaning">{words[at]?.ml}</p>
        <p>{ayah.en}</p>
        <p lang="ml">{ayah.ml}</p>
      </div>
    </div>
  );
}
