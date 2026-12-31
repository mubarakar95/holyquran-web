"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { prefetchPage } from "@/lib/qcf4";
import { RECITERS } from "@/lib/types";
import LivePages from "./LivePage";
import type { Hall } from "./palace/hall";
import { useNear, useScene } from "./palace/useScene";
import Say from "./Say";
import { PLACES, sound, useSound } from "./sound";

/** What the mushaf can do, one after another, and the part and the two pages that each is shown on. */
const SHOWS: { kind: "hear" | "word" | "mean" | "go"; icon: QalamName; name: string; juz: number; first: number }[] = [
  { kind: "hear", icon: "play", name: "Hear it, ayah by ayah", juz: 1, first: 1 },
  { kind: "word", icon: "text", name: "Touch a word for its meaning", juz: 1, first: 1 },
  { kind: "mean", icon: "translate", name: "Read the meaning with it", juz: 14, first: 281 },
  { kind: "go", icon: "mushaf", name: "Open any page from its edge", juz: 30, first: 603 },
];
/** One ayah or word is marked for as long as this, and each thing is shown for so many of them. */
const [BEAT, BEATS] = [1050, 7];
/** What each word of Al-Fatihah means. */
const FATIHAH = [
  ["In (the) name", "(of) Allah", "the Most Gracious", "the Most Merciful"],
  ["All praises and thanks", "(be) to Allah", "the Lord", "of the universe"],
  ["The Most Gracious", "the Most Merciful"],
  ["(The) Master", "(of the) Day", "(of the) Judgment"],
  ["You Alone", "we worship", "and You Alone", "we ask for help"],
  ["Guide us", "(to) the path", "the straight"],
  ["(The) path", "(of) those", "You have bestowed (Your) Favors", "on them", "not (of)", "those who earned (Your) wrath", "on themselves", "and not", "(of) those who go astray"],
];
/** Every word of it in turn, for when nothing is heard. */
const WORDS = FATIHAH.flatMap((ayah, a) => ayah.map((_, w) => [a, w] as const));

/** The hall of the thirty parts. One comes out of the ring, and opens as two pages of the mushaf itself. */
export default function Parts({ beside, full, shown }: { beside: string; full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const near = useNear(root);
  const [{ step, beat }, setAt] = useState({ step: 0, beat: 0 });
  const { kind, juz, first } = SHOWS[step];
  /** The part that lies open in the hall. */
  const [open, setOpen] = useState(0);
  const [ready, setReady] = useState(0);

  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement): Promise<Hall> => {
    const { hall } = await import("./palace/hall");
    setOpen(0);
    return hall(view, {
      family: getComputedStyle(scene.querySelector(".parts-letters")!).fontFamily,
      juz: SHOWS[0].juz,
      open: (n, is) => setOpen(is ? n : 0),
      seat: () => {
        const [all, leaf] = [view.getBoundingClientRect(), book.current!.querySelector(".leaf-right")!.getBoundingClientRect()];
        return { x: (leaf.left + leaf.width / 2 - all.left) / all.width, y: (leaf.top + leaf.height / 2 - all.top) / all.height, high: leaf.height / all.height };
      },
    });
  }, []);
  const { state, inside, live } = useScene({ scene: root, canvas, full, wanted: shown, make, half: 0.3 });

  // A page brings its own lettering. It is shown once that has come, or it would be empty boxes at first.
  useEffect(() => {
    if (!near) return;
    let gone = false;
    Promise.allSettled([first, first + 1].map(prefetchPage)).then(() => gone || setReady(first));
    return () => {
      gone = true;
    };
  }, [near, first]);
  useEffect(() => live.current?.pick(juz), [juz, live, state]);

  const lies = state === "flat" || (state === "live" && open === juz && ready === first);
  useEffect(() => {
    // Once it has come into view.
    const wait = setTimeout(() => live.current?.cover(lies), lies ? 600 : 0);
    return () => clearTimeout(wait);
  }, [lies, live]);

  // While the opening of the Quran is recited, it is what lies open.
  const { reciting, key } = useSound();
  const held = reciting && key.startsWith("1:");
  const [far, setFar] = useState(0);
  useEffect(() => {
    if (!held) return;
    setAt((at) => (SHOWS[at.step].juz === 1 ? at : { step: 0, beat: 0 })); // eslint-disable-line react-hooks/set-state-in-effect
    const follow = setInterval(() => setFar(sound.far()), 120);
    return () => clearInterval(follow);
  }, [held]);
  useEffect(() => {
    if (!lies || !inside || !full) return;
    const go = setInterval(() => {
      if (document.hidden) return;
      setAt(({ step, beat }) => (beat + 1 < BEATS ? { step, beat: beat + 1 } : { step: (step + 1) % (held ? 2 : SHOWS.length), beat: 0 }));
    }, BEAT);
    return () => clearInterval(go);
  }, [lies, inside, full, held]);
  useEffect(() => {
    if (!lies) return;
    const next = SHOWS[(step + 1) % SHOWS.length].first;
    for (const page of [next, next + 1]) prefetchPage(page).catch(() => {});
  }, [lies, step]);

  // Where the voice is, or where it would be.
  const said = held ? +key.split(":")[1] - 1 : beat % 7;
  const [a, w] = held ? [said, Math.min(FATIHAH[said].length - 1, Math.floor(far * FATIHAH[said].length))] : WORDS[(11 + beat) % WORDS.length];
  const shows = lies && ready === first;
  const ayah = !shows ? null : kind === "hear" ? `1:${said + 1}` : kind === "mean" ? "17:1" : null;
  const word = shows && kind === "word" ? { verseKey: `1:${a + 1}`, wordIndex: w } : null;
  useEffect(() => {
    if (kind !== "word" || !tip.current) return;
    const [all, at] = [book.current!.getBoundingClientRect(), book.current!.querySelector(`[data-word="1:${a + 1}:${w + 1}"]`)?.getBoundingClientRect()];
    if (!at) return;
    tip.current.style.left = `${at.left + at.width / 2 - all.left}px`;
    tip.current.style.top = `${at.top - all.top}px`;
  }, [kind, a, w, shows]);
  const told = {
    hear: `Al-Fatihah 1:${said + 1}, ${RECITERS[PLACES.hall.by!].name}`,
    word: `Al-Fatihah 1:${a + 1}`,
    mean: beside,
    go: "A tab for each juz, and 604 pages between them.",
  }[kind];

  return (
    <section ref={root} className="scene scene-parts" data-place="hall" data-track data-state={state} data-inside={inside || undefined} data-open={lies || undefined}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/hall/${t}.webp`} alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        <div ref={canvas} aria-hidden className="front-live" />
        <span aria-hidden lang="ar" className="arabic parts-letters" />

        <div className="parts-first">
          <h2>Every page <br />in its place.</h2>
          <p>30 juz and 604 pages, with fifteen lines on each.</p>
        </div>

        {/* It is shown here, and used in the mushaf. */}
        <div ref={book} className="parts-page" data-shows={kind} inert>
          <LivePages first={ready || first} ready={ready > 0} left={kind === "mean"} ayah={ayah} word={word} />
          {word && <span ref={tip} className="page-tip"><b key={`${a}:${w}`}>{FATIHAH[a][w]}</b></span>}
        </div>
        <div aria-hidden className="page-dock">
          <span className="page-dock-tools">
            {SHOWS.map((s, i) => <i key={s.kind} data-on={i === step || undefined}><Qalam name={s.icon} size={20} /></i>)}
          </span>
          <span key={step} className="page-dock-told"><b>{SHOWS[step].name}</b><small>{told}</small></span>
        </div>
        <Say title={<>It stays <br />where you <br />learnt it.</>} href="/mushaf" go="Open the mushaf" inert={!inside}>
          Every line ends where it does in the Madinah mushaf, two pages at a time.
        </Say>
      </div>
    </section>
  );
}
