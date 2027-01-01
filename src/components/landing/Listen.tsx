"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Drawn } from "./palace/view";
import { useNear, useScene } from "./palace/useScene";
import Petals from "./Petals";
import Say from "./Say";
import { sound } from "./sound";

/** What the check can find, by the names that it has on the site. */
const KINDS = ["Different word", "Left out", "Extra word", "Shadda not heard", "Qalqalah not heard", "Passage skipped"] as const;
/** What is slipped on, one each time the ayahs are said: the words, and the kind it is. */
const SLIPS: { at: number[]; kind: number }[] = [
  { at: [3], kind: 1 },
  { at: [2], kind: 3 },
  { at: [7], kind: 0 },
  { at: [4], kind: 4 },
  { at: [5, 6, 7, 8], kind: 5 },
  { at: [1], kind: 2 },
];
/** How long a word takes, how long a slip stands, and how long it rests when all is said. */
const [WORD, STANDS, REST] = [560, 2100, 2600];

/** The hall that listens. An ayah is recited in it, and every word lights up as it is heard. */
export default function Listen({ ayahs, full, shown }: { ayahs: { key: string; arabic: string }[]; full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const near = useNear(root);
  const voice = useRef({ loud: 0, far: 0 });
  /** How many words were heard, and which slip stands. */
  const [said, setSaid] = useState(0);
  const [slip, setSlip] = useState<(typeof SLIPS)[number] | null>(null);
  const make = useCallback(async (view: HTMLCanvasElement): Promise<Drawn> => {
    const { voice: drawn } = await import("./palace/voice");
    return drawn(view, {
      // A voice is never as loud all the way through a word.
      loud: () => (sound.now.reciting ? sound.level() : voice.current.loud * (0.62 + 0.38 * Math.sin(performance.now() / 130))),
      far: () => voice.current.far,
    });
  }, []);
  const { state, inside } = useScene({ scene: root, canvas, full, wanted: shown, make, half: 0.24 });

  const lines = ayahs.map((a) => a.arabic.split(" "));
  const many = lines.flat().length;
  const first = lines[0].length;
  const keys = ayahs.map((a) => a.key).join();

  // It is recited only while it is looked at.
  useEffect(() => {
    if (!full || !near) return;
    let [at, round, next] = [0, 0, 0];
    let stands: (typeof SLIPS)[number] | null = null;
    const tell = (n: number, loud: number) => {
      voice.current = { loud, far: Math.max(0, n - 0.5) / many };
      setSaid(n);
    };
    const step = () => {
      const gone = +root.current!.style.getPropertyValue("--p");
      if (document.hidden || gone < 0.08) return;
      const { reciting, key } = sound.now;
      const which = keys.split(",").indexOf(key);
      // While a reciter is heard, the words follow the voice, and nothing is wrong with it.
      if (reciting && which >= 0) {
        const own = which ? many - first : first;
        tell((which ? first : 0) + Math.min(own, Math.floor(sound.far() * (own + 0.4)) + 1), 1);
        if (stands) setSlip((stands = null));
        [at, next] = [many, performance.now() + 3600];
        return;
      }
      if (performance.now() < next) return;
      if (stands) {
        // It is said again, and is right.
        at = stands.at.at(-1)! + 1;
        setSlip((stands = null));
        tell(at, 1);
        next = performance.now() + WORD * 1.6;
        return;
      }
      if (at >= many) {
        at = 0;
        round++;
        tell(0, 0);
        next = performance.now() + 900;
        return;
      }
      const wrong = SLIPS[round % SLIPS.length];
      if (at === wrong.at[0]) {
        setSlip((stands = wrong));
        tell(at, 0.12);
        next = performance.now() + STANDS;
        return;
      }
      tell(++at, 1);
      next = performance.now() + (at === many ? REST : at === first ? WORD * 2 : WORD);
      if (at === many) voice.current.loud = 0.08;
    };
    const turn = setInterval(step, 90);
    return () => clearInterval(turn);
  }, [full, near, many, first, keys]);

  // Without motion one sees how a slip is marked.
  const stands = full ? slip : SLIPS[0];
  const heard = full ? said : many;

  return (
    <section ref={root} className="scene scene-listen" data-place="iwan" data-track data-state={state}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/iwan/${t}.webp`} alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        <div ref={canvas} aria-hidden className="front-live" />
        {full && <Petals />}
        <div className="listen-first">
          <h2>An AI <br />that listens.</h2>
          <p>Recite, and it follows your words, your letters and your tajweed.</p>
        </div>

        <div className="heard">
          <div lang="ar" dir="rtl" className="arabic heard-words">
            {lines.map((line, l) => (
              <p key={l}>
                {line.map((w, k) => {
                  const i = (l ? first : 0) + k;
                  const wrong = stands?.at.includes(i);
                  return <span key={k} data-said={(i < heard && !wrong) || undefined} data-now={(full && !stands && i === heard - 1) || undefined} data-slip={wrong || undefined}>{w}{" "}</span>;
                })}
              </p>
            ))}
          </div>
          <ul aria-label="What it can find" className="heard-kinds">
            {KINDS.map((k, i) => <li key={k} data-on={stands?.kind === i || undefined}>{k}</li>)}
          </ul>
        </div>

        <Say title={<>A slip, <br />caught at <br />the word.</>} href="/ai" go="Recite to it" inert={!inside}>
          It runs on your own device, so your voice never leaves it. It can be wrong: keep reciting to a teacher too.
        </Say>
      </div>
    </section>
  );
}
