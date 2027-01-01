"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import DotNumber from "@/components/glass/DotNumber";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { prefetchPage } from "@/lib/qcf4";
import { RECITERS } from "@/lib/types";
import LivePages from "./LivePage";
import type { Hall } from "./palace/hall";
import { useNear, useScene } from "./palace/useScene";
import Say from "./Say";
import Still from "./Still";
import { PLACES, sound, useSound } from "./sound";

/** What the mushaf can do, one after another, and the two pages that each is shown on. */
const SHOWS: { kind: "hear" | "word" | "mean" | "go"; icon: QalamName; name: string; first: number }[] = [
  { kind: "hear", icon: "headphones", name: "Hear it, ayah by ayah", first: 1 },
  { kind: "word", icon: "text", name: "Touch a word for its meaning", first: 1 },
  { kind: "mean", icon: "translate", name: "Read the meaning with it", first: 281 },
  { kind: "go", icon: "mushaf", name: "Open any page from its edge", first: 603 },
];
const PLACES_OPEN = [...new Set(SHOWS.map((s) => s.first))];
/** How long the pages of the site take to be laid over those of the book, which look the same. */
const LAID = 700;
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

/** The hall of the thirty parts. One comes out of the ring and opens as a book does, and then the mushaf itself lies on it. */
export default function Parts({ beside, fatihah, full, shown }: { beside: { arabic: string; en: string }; fatihah: string[]; full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const feats = useRef<HTMLDivElement>(null);
  const near = useNear(root);
  const [{ step, beat }, setAt] = useState({ step: 0, beat: 0 });
  const { kind, first } = SHOWS[step];
  /** The page that the book in the hall lies open at, those that are laid on it, and whether they are ready. */
  const [open, setOpen] = useState(0);
  const [laid, setLaid] = useState(0);
  const [ready, setReady] = useState(0);

  const make = useCallback(async (view: HTMLCanvasElement, scene: HTMLElement): Promise<Hall> => {
    const { hall } = await import("./palace/hall");
    setOpen(0);
    // It stays where it is, and to ask for its place has the page laid out, so it is not asked for with every frame.
    let [seat, until] = [{ x: 0, y: 0, high: 1 }, 0];
    return hall(view, {
      family: getComputedStyle(scene.querySelector(".parts-letters")!).fontFamily,
      page: SHOWS[0].first,
      pages: PLACES_OPEN,
      open: setOpen,
      seat: () => {
        if (performance.now() < until) return seat;
        until = performance.now() + 600;
        const [all, two] = [view.getBoundingClientRect(), book.current!.querySelector(".spread")!.getBoundingClientRect()];
        return (seat = { x: (two.left + two.width / 2 - all.left) / all.width, y: (two.top + two.height / 2 - all.top) / all.height, high: two.height / all.height });
      },
    });
  }, []);
  const { state, inside, live } = useScene({ scene: root, canvas, full, wanted: shown, make, half: 0.3 });

  // The pages of the site fade first, and then the leaves under them are turned.
  useEffect(() => {
    const wait = setTimeout(() => live.current?.pick(first), 380);
    return () => clearTimeout(wait);
  }, [first, live, state]);

  // They are laid out only once the book is still, for that holds up what moves, and shown when their lettering has come.
  const still = state === "flat" ? first : open;
  useEffect(() => {
    if (!near || still !== first) return;
    let [gone, wait] = [false, 0];
    Promise.allSettled([first, first + 1].map(prefetchPage)).then(() => {
      if (gone) return;
      setLaid(first);
      wait = window.setTimeout(() => setReady(first), LAID);
    });
    return () => {
      gone = true;
      clearTimeout(wait);
    };
  }, [near, first, still]);
  const lies = still === first && ready === first && laid === first;

  // While the opening of the Quran is recited, it is what lies open.
  const { reciting, key } = useSound();
  const held = reciting && key.startsWith("1:");
  const [far, setFar] = useState(0);
  useEffect(() => {
    if (!held) return;
    setAt((at) => (SHOWS[at.step].first === 1 ? at : { step: 0, beat: 0 })); // eslint-disable-line react-hooks/set-state-in-effect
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
  const ayah = !lies ? null : kind === "hear" ? `1:${said + 1}` : kind === "mean" ? "17:1" : null;
  const word = lies && kind === "word" ? { verseKey: `1:${a + 1}`, wordIndex: w } : null;
  useEffect(() => {
    if (kind !== "word" || !tip.current) return;
    const [all, at] = [book.current!.getBoundingClientRect(), book.current!.querySelector(`[data-word="1:${a + 1}:${w + 1}"]`)?.getBoundingClientRect()];
    if (!at) return;
    tip.current.style.left = `${at.left + at.width / 2 - all.left}px`;
    tip.current.style.top = `${at.top - all.top}px`;
  }, [kind, a, w, lies]);

  // The cards lean after the hand.
  useEffect(() => {
    if (!inside || !full) return;
    const lean = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      feats.current!.style.setProperty("--x", (e.clientX / window.innerWidth - 0.65).toFixed(3));
      feats.current!.style.setProperty("--y", (e.clientY / window.innerHeight - 0.6).toFixed(3));
    };
    window.addEventListener("pointermove", lean, { passive: true });
    return () => window.removeEventListener("pointermove", lean);
  }, [inside, full]);

  const shows: Record<typeof kind, ReactNode> = {
    hear: (
      <>
        <span className="feat-ring" style={{ "--far": held ? far : (beat + 1) / BEATS } as CSSProperties}><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="27" /><circle cx="30" cy="30" r="27" pathLength="1" /></svg><b>{said + 1}</b></span>
        <span className="hifz-wave">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ animationDelay: `${-(i * 7) % 11 * 0.13}s` }} />)}</span>
      </>
    ),
    word: (
      <>
        <span lang="ar" dir="rtl" className="arabic" key={`${a}:${w}`}>{fatihah[a].split(" ")[w]}</span>
        <b className="feat-means" key={`${a}-${w}`}>{FATIHAH[a][w]}</b>
      </>
    ),
    mean: <span className="feat-text">{beside.en}</span>,
    go: (
      <>
        <DotNumber text="604" height={58} />
        <span className="feat-tabs">{Array.from({ length: 30 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</span>
      </>
    ),
  };
  const told = { hear: `Al-Fatihah, ${RECITERS[PLACES.hall.by!].name}`, word: `Al-Fatihah 1:${a + 1}`, mean: "Al-Isra 17:1", go: "Pages, and a tab for each juz" };

  return (
    <section ref={root} className="scene scene-parts" data-place="hall" data-track data-state={state} data-inside={inside || undefined} data-open={lies || undefined} data-out={state === "flat" || open > 0 || undefined}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        <Still of={{ day: "hall/day", night: "hall/night" }} />
        <div ref={canvas} aria-hidden className="front-live" />
        <span aria-hidden lang="ar" className="arabic parts-letters" />

        <div className="parts-first">
          <h2>Every page <br />in its place.</h2>
          <p>30 juz and 604 pages, with fifteen lines on each.</p>
        </div>

        {/* It is shown here, and used in the mushaf. */}
        <div ref={book} className="parts-page" data-shows={kind} inert>
          <LivePages first={laid || first} ready={laid > 0} left={kind === "mean"} ayah={ayah} word={word} />
          {word && <span ref={tip} className="page-tip"><b key={`${a}:${w}`}>{FATIHAH[a][w]}</b></span>}
        </div>
        {/* What it can do, on cards that float over it. The one that is shown stands before the others. */}
        <div ref={feats} aria-hidden className="feats">
          {SHOWS.map((s, i) => (
            <span key={s.kind} className="feat" data-kind={s.kind} data-at={(i - step + SHOWS.length) % SHOWS.length}>
              <span className="feat-in">
                <span className="feat-head"><i><Qalam name={s.icon} size={20} /></i><span><b>{s.name}</b><small>{told[s.kind]}</small></span></span>
                <span className="feat-show">{shows[s.kind]}</span>
              </span>
            </span>
          ))}
        </div>
        <Say title={<>It stays <br />where you <br />learnt it.</>} href="/mushaf" go="Open the mushaf" inert={!inside}>
          Every line ends where it does in the Madinah mushaf, two pages at a time.
        </Say>
      </div>
    </section>
  );
}
