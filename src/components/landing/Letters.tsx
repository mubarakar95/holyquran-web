"use client";

import { useEffect, useRef, useState } from "react";
import { cut, letters, type Letters as State } from "./solid/letters";
import Stage from "./solid/Stage";

interface Props {
  words: { arabic: string; ml: string | null }[];
  ayah: { en: string; ml: string; key: string };
  full: boolean;
}

/** An ayah standing on the wall of the garden. Each word can be pressed for its meaning. */
export default function Letters({ words, ayah, full }: Props) {
  const [at, setAt] = useState(words.length - 1);
  const place = useRef<HTMLDivElement>(null);
  const state = useRef<State>({ words: [], on: at, lifts: words.map(() => 0), buttons: [] });

  useEffect(() => {
    state.current.on = at;
    if (!full) state.current.lifts = words.map((_, i) => +(i === at));
    place.current!.querySelector("canvas")!.dispatchEvent(new Event("redraw"));
  }, [at, full, words]);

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
          {words.map((w, i) => (
            <button
              key={i}
              ref={(button) => void (state.current.buttons[i] = button)}
              type="button"
              aria-pressed={i === at}
              onClick={() => setAt(i)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setAt(i)}
            >
              <span>{w.arabic}</span>
            </button>
          ))}
        </p>
      </div>
      <div className="stones-said glass-card">
        <p key={at} lang="ml" className="words-meaning" aria-live="polite">{words[at]?.ml}</p>
        <p>{ayah.en}</p>
        <p lang="ml">{ayah.ml}</p>
      </div>
    </div>
  );
}
