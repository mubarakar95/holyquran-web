"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { prefetchPage } from "@/lib/qcf4";
import LivePages from "./LivePage";
import type { Drawn } from "./palace/view";
import { useNear, useScene } from "./palace/useScene";
import { Go } from "./Say";
import { SURAHS } from "@/lib/surahs";
import { sound } from "./sound";

/** The page that most people begin with, and how many words are on it. */
const PAGE = 604;
/** The three lessons of a day of hifz, as the app has them: what each is called, what it holds, and how long it has been held. */
const LESSONS = [
  { kind: "New", own: "Sabaq", surah: 104, told: "Learn 5 ayahs", kept: 0.12 },
  { kind: "Recent", own: "Sabqi", surah: 105, told: "Still settling", kept: 0.55 },
  { kind: "Older", own: "Manzil", surah: 112, told: "Held by heart", kept: 0.92 },
] as const;
/** Between these the row of cards goes from its first to its last. */
const [FROM, TO] = [0.6, 0.83];
const THEMES = ["light", "creme", "dark"];
/** How long a word takes to say, and how long the whole page is looked at. */
const [WORD, REST] = [430, 2600];
/** How long the words stay as they are after the voice, until it goes on. */
const HOLDS = 4600;
/** The word that is slipped on, to be seen put right. */
const SLIP = "113:4:2";

/** The school. The words of a page go, and come back as they are said from memory. Then a lamp is lit for every juz. */
export default function Hifz({ said: spoken, word, full, shown }: { said: string[]; word: { arabic: string; means: string }; full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const near = useNear(root);
  const [ready, setReady] = useState(false);
  const [said, setSaid] = useState(0);
  const make = useCallback(async (view: HTMLCanvasElement): Promise<Drawn> => {
    const { lamps } = await import("./palace/lamps");
    return lamps(view, () => sound.level());
  }, []);
  const { state, inside } = useScene({ scene: root, canvas, full, wanted: shown, make, half: 0.41 });

  // The row of cards goes along with the page, from wherever it was left by hand.
  useEffect(() => {
    if (!near) return;
    const [el, scene] = [rail.current!, root.current!];
    let [frame, was, at] = [0, -1, -1];
    // Each card turns to the reader as it comes to the middle.
    const cards = [...el.children] as HTMLElement[];
    const turn = () => {
      const [wide, from] = [el.clientWidth, el.scrollLeft];
      for (const card of cards) card.style.setProperty("--d", Math.max(-1, Math.min(1, ((card.offsetLeft - el.offsetLeft + card.offsetWidth / 2 - from) / wide - 0.5) * 1.6)).toFixed(3));
    };
    turn();
    el.addEventListener("scroll", turn, { passive: true });
    window.addEventListener("resize", turn);
    const go = () => {
      frame = requestAnimationFrame(go);
      if (!el.parentElement!.hasAttribute("data-on") && was >= 0) return;
      const gone = Math.min(1, Math.max(0, (+scene.style.getPropertyValue("--p") - FROM) / (TO - FROM)));
      if (gone === was) return;
      const all = el.scrollWidth - el.clientWidth;
      // A hand may have moved it since.
      if (was < 0 || Math.abs(el.scrollLeft - at) > 2) at = was < 0 ? gone * all : el.scrollLeft;
      else at += (gone - was) * all;
      if (gone === 0 || gone === 1) at = gone * all;
      at = Math.min(all, Math.max(0, at));
      el.scrollLeft = at;
      was = gone;
    };
    frame = requestAnimationFrame(go);
    const seen = new IntersectionObserver((all) => all.forEach((e) => (e.target as HTMLElement).toggleAttribute("data-off", !e.isIntersecting)), { root: el });
    for (const card of el.children) seen.observe(card);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", turn);
      window.removeEventListener("resize", turn);
      seen.disconnect();
    };
  }, [near]);

  useEffect(() => {
    if (!near) return;
    let gone = false;
    Promise.allSettled([PAGE - 1, PAGE].map(prefetchPage)).then(() => gone || setReady(true));
    return () => {
      gone = true;
    };
  }, [near]);

  // It is recited only while it is looked at.
  useEffect(() => {
    if (!ready || !full) return;
    const box = page.current!;
    const words = () => [...box.querySelectorAll<HTMLElement>(".leaf-left [data-word]")];
    let [at, next] = [-1, 0];
    const recited = (all: HTMLElement[]) => {
      const { reciting, key } = sound.now;
      const from = all.findIndex((w) => w.dataset.word!.startsWith(`${key}:`));
      if (!reciting || from < 0) return false;
      const ayah = all.filter((w) => w.dataset.word!.startsWith(`${key}:`)).length;
      const upto = from + Math.min(ayah, Math.floor(sound.far() * (ayah + 0.4)) + 1);
      all.forEach((w, i) => {
        w.style.transitionDelay = "0s";
        w.dataset.said = i < upto ? "yes" : "no";
        delete w.dataset.slip;
        if (i === upto - 1) w.dataset.now = "";
        else delete w.dataset.now;
      });
      setSaid(upto);
      return true;
    };
    const step = () => {
      const gone = +root.current!.style.getPropertyValue("--p");
      if (document.hidden || gone < 0.1 || gone > 0.47) return;
      const all = words();
      if (!all.length) return;
      // While it is recited, the words follow the voice.
      if (recited(all)) {
        [at, next] = [-1, performance.now() + HOLDS];
        return;
      }
      if (performance.now() < next) return;
      if (at < 0) {
        // All of them go, from the top of the page.
        all.forEach((w, i) => {
          delete w.dataset.slip;
          w.style.transitionDelay = `${i * 22}ms`;
          w.dataset.said = "no";
        });
        at = 0;
        setSaid(0);
        next = performance.now() + 700 + all.length * 22 + 900;
        return;
      }
      if (at === all.length) {
        delete all[at - 1].dataset.now;
        at = -1;
        next = performance.now() + REST;
        return;
      }
      if (at) delete all[at - 1].dataset.now;
      const word = all[at];
      word.style.transitionDelay = "0s";
      word.dataset.said = "yes";
      word.dataset.now = "";
      const slip = word.dataset.word === SLIP;
      if (slip) word.dataset.slip = "";
      const last = all[at + 1]?.dataset.word?.split(":")[1] !== word.dataset.word?.split(":")[1];
      setSaid(++at);
      // A breath after each ayah.
      next = performance.now() + (slip ? 1500 : last ? 620 : 0);
    };
    const turn = setInterval(step, WORD);
    const follow = setInterval(() => sound.now.reciting && step(), 90);
    return () => {
      clearInterval(turn);
      clearInterval(follow);
      for (const w of words()) {
        delete w.dataset.said;
        delete w.dataset.now;
        delete w.dataset.slip;
      }
    };
  }, [ready, full]);

  return (
    <section ref={root} className="scene scene-hifz" data-place="school" data-track data-state={state}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/school/${t}.webp`} alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        <div ref={canvas} aria-hidden className="front-live" />

        <div className="hifz-first">
          <h2>Carry it <br />in your heart.</h2>
          <p>A few ayahs a day, and a light for every juz you keep.</p>
        </div>

        <div className="say hifz-tell">
          <h2>Say it <br />from <br />memory.</h2>
          <p>The words hide, and come back one by one as you recite. A slip is shown right where it happens.</p>
          {/* Without motion the pages are only shown, and nothing is counted. */}
          {full && <div aria-hidden className="hifz-count">
            <span className="hifz-wave">{Array.from({ length: 15 }, (_, i) => <i key={i} style={{ animationDelay: `${-(i * 7) % 11 * 0.13}s` }} />)}</span>
            <DotNumber text={String(said)} height={64} />
            <b>words from memory</b>
          </div>}
        </div>
        <div ref={page} className="hifz-page" inert><span aria-hidden className="hifz-cover">{["day", "night"].map((t) => <Image key={t} src={`/landing/book/open-${t}.webp`} alt="" fill sizes="(min-width: 1024px) 70vw, 110vw" className={`by-${t}`} draggable={false} />)}</span><LivePages first={PAGE - 1} ready={ready} /></div>
        {/* What one keeps by heart, card by card. The row goes on as the page does, and can be moved by hand. */}
        <div className="keep" data-on={inside || undefined} inert={!inside}>
          <div className="keep-say">
            <h2>Keep what you learn.</h2>
            <p>What is learned fades, unless it is gone over. The hifz app brings each lesson back before you would lose it.</p>
            <Go href="/demo">Try the hifz app</Go>
          </div>
          <div ref={rail} className="keep-rail" tabIndex={inside ? 0 : -1} role="group" aria-label="What the hifz app does">
            <Card tone="ember" place="palace" title="A little every day" text="A lesson is a few ayahs, half a page at most. You choose how many a day.">
              <Lesson n={0} />
            </Card>
            <Card tone="plum" place="garden" title="New, recent, older" text="Three strands, as a hifz teacher keeps them: sabaq, sabqi and manzil.">
              {LESSONS.map((l, i) => <Lesson key={l.kind} n={i} />)}
            </Card>
            <Card tone="teal" place="court" title="Recite, and be heard" text="Each word is checked as you say it. A slip is marked right where it happens.">
              <span className="keep-recite">
                <span lang="ar" dir="rtl" className="arabic">{spoken.join(" ").split(" ").map((w, i) => <span key={i} style={{ "--i": i } as CSSProperties} data-slip={i === 5 || undefined}>{w} </span>)}</span>
                <span className="hifz-wave">{Array.from({ length: 21 }, (_, i) => <i key={i} style={{ animationDelay: `${-(i * 7) % 11 * 0.13}s` }} />)}</span>
              </span>
            </Card>
            <Card tone="dusk" place="terrace" title="A plan with an end" text="A surah, a juz or the whole Quran, and the day you would finish at your pace.">
              {near && <Screen of="plan" />}
            </Card>
            <Card tone="rose" place="arches" title="Go over it again" text="Hear an ayah as many times as you need, from ten reciters, as slowly as you like.">
              <span className="keep-again">
                {[0, 1, 2, 3].map((i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}
                <DotNumber text="7" height={74} /><b>times</b>
              </span>
            </Card>
            <Card tone="night" place="lake" title="A path to walk" text="Surah by surah, from the last four, where most people begin.">
              {near && <Screen of="path" />}
            </Card>
            <Card tone="plum" place="hall" title="Test yourself" text="Cards and a quiz for the words of the Quran, until you know them on sight.">
              <span className="keep-flip"><span><span lang="ar" dir="rtl" className="arabic">{word.arabic}</span><b>{word.means}</b></span></span>
            </Card>
            <Card tone="ember" place="school" title="See it grow" text="Every ayah you hold is counted, and every day that you came back.">
              {near && <Screen of="hifz" from="/landing/hifz/lessons" />}
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A lesson, as the app draws it. */
function Lesson({ n }: { n: number }) {
  const { kind, own, surah, told, kept } = LESSONS[n];
  return (
    <span className={`lesson lesson-${n}`} style={{ "--kept": kept } as CSSProperties}>
      <span className="lesson-head"><b>{SURAHS[surah - 1].name}</b><small>{kind}, {own}</small></span>
      <span className="lesson-name"><span lang="ar" dir="rtl" className="arabic">{SURAHS[surah - 1].arabic}</span></span>
      <span className="lesson-foot">
        <span>{told}</span>
        <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" /><circle cx="20" cy="20" r="17" pathLength="1" /></svg>
      </span>
    </span>
  );
}

/** A picture of the app, on a phone. */
function Screen({ of, from = `/landing/app/${of}` }: { of: string; from?: string }) {
  return (
    <span className="keep-phone">
      <span className="phone-glass">
        <span className="phone-screen" data-on>
          {THEMES.map((t) => <Image key={t} src={`${from}-${t}.webp`} alt="" fill sizes="300px" className={`in-${t}`} draggable={false} />)}
        </span>
        <span className="phone-top"><b>9:41</b><i /><em /></span>
      </span>
    </span>
  );
}

/** Where the cards look out on: every part of the palace that this page goes through. */
const both = (of: string, by = "/") => ["day", "night"].map((t) => `/landing/${of}${by}${t}.webp`);
const PLACES = { palace: ["/landing/palace/day-palace.webp", "/landing/palace/night-palace.webp"], garden: both("garden", "-"), court: both("court"), terrace: both("terrace"), arches: both("arches"), lake: ["/landing/lake/night.webp"], hall: both("hall"), school: both("school") };

/** One thing that the app does, before a view of the palace. */
function Card({ tone, place, title, text, children }: { tone: "ember" | "plum" | "teal" | "dusk" | "rose" | "night"; place: keyof typeof PLACES; title: string; text: string; children: ReactNode }) {
  return (
    <article className="keep-card" data-tone={tone}>
      <span aria-hidden className="keep-ground">
        {PLACES[place].map((src, i, all) => <Image key={src} src={src} alt="" fill sizes="(max-height: 619px) 700px, 900px" className={all.length > 1 ? (i ? "by-night" : "by-day") : undefined} draggable={false} />)}
      </span>
      <span aria-hidden className="keep-art">{children}</span>
      <div className="keep-told"><h3>{title}</h3><p>{text}</p></div>
    </article>
  );
}
