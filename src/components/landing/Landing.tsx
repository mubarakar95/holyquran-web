"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { Bead } from "@/components/glass/kit";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { usePlayer } from "@/components/site/Player";
import { auraStyle } from "@/lib/aura";
import { moves } from "@/lib/light";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { HOME } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";
import { RECITERS } from "@/lib/types";
import Eclipse, { type Scene } from "./Eclipse";
import LivePage from "./LivePage";

const SCENES: Scene[] = [
  { id: "top", name: "The Quran", aura: "clay", form: "ring" },
  { id: "mushaf", name: "The mushaf", aura: "sky", form: "page" },
  { id: "words", name: "Word by word", aura: "sage", form: "ruler", about: [93] },
  { id: "similar", name: "Similar verses", aura: "orchid", form: "ruler", about: [11, 27] },
  { id: "listen", name: "Listening", aura: "sky", form: "wave" },
  { id: "begin", name: "Begin", aura: "clay", form: "sun" },
];
const PLACES: [string, string][] = [["Read", HOME], ["Mushaf", "/mushaf"], ["Learn", "/learn"], ["Similar verses", "/mushtabihat"]];
const STARTS: { icon: QalamName; name: string; note: string; href: string }[] = [
  { icon: "ornament", name: "Al-Fatihah", note: "Seven ayahs, said in every prayer", href: surahHref(1) },
  { icon: "star", name: "Juz 30", note: "Short surahs, a good place to start memorising", href: "/juz/30" },
  { icon: "mushaf", name: "The mushaf", note: "604 pages of fifteen lines", href: "/mushaf" },
  { icon: "cards", name: "The words", note: "Flash cards and quizzes", href: "/learn" },
];
const TOUR = 2600;

interface Props {
  words: { arabic: string; ml: string | null }[];
  ayah: { key: string; en: string; ml: string };
  pair: { surah: number; ayah: number; words: { text: string; only: boolean }[] }[];
  /** How many similar pairs there are. */
  pairs: number;
}

/** The first page: six scenes in one light, each holding a piece of the site that works. */
export default function Landing({ words, ayah, pair, pairs }: Props) {
  const router = useRouter();
  const [scene, setScene] = useState(0);
  const [pointed, setPointed] = useState<number | null>(null);
  const [surah, setSurah] = useState(0);
  const last = useLastRead();
  const { current, playing } = usePlayer();

  const point = useCallback((at: number | null) => {
    setPointed(at);
    if (at !== null) setSurah(at);
  }, []);

  // Goes round the surahs by itself, until one is pointed at.
  useEffect(() => {
    if (scene !== 0 || pointed !== null) return;
    const on = setInterval(() => !document.hidden && moves() && setSurah((s) => (s + 1) % SURAHS.length), TOUR);
    return () => clearInterval(on);
  }, [scene, pointed]);

  const heard = current ? +current.split(":")[0] - 1 : null;
  const lit = useMemo(() => {
    if (pointed !== null) return [pointed];
    if (scene === 0) return [surah];
    if (SCENES[scene].form === "wave" && heard !== null) return [heard];
    return SCENES[scene].about ?? [];
  }, [pointed, scene, surah, heard]);

  // A ray leads to its surah. A finger only chooses it, since it covers several.
  const follow = (e: MouseEvent) => {
    if (pointed === null || (e.target as Element).closest("a, button")) return;
    if ((e.nativeEvent as PointerEvent).pointerType === "mouse") router.push(surahHref(pointed + 1));
  };

  return (
    <div className="landing" data-pointing={pointed !== null || undefined} style={auraStyle(SCENES[scene].aura)} onClick={follow}>
      <Eclipse scenes={SCENES} lit={lit} sounding={playing} onScene={setScene} onPoint={point} />

      <header className="landing-bar">
        <a href="#top" className="wordmark">
          <span className="mark"><Qalam name="ornament" size={23} nuqta="var(--glow)" /></span>
          <span>Quran <small>Easy Malayalam</small></span>
        </a>
        <nav aria-label="Site" className="landing-places">
          {PLACES.map(([name, href]) => <Link key={href} href={href}>{name}</Link>)}
        </nav>
        <Link href={HOME} className="chip landing-open">
          Open the Quran <Qalam name="arrowRight" size={17} nuqta="var(--mid)" />
        </Link>
      </header>

      <nav aria-label="On this page" className="landing-marks">
        {SCENES.map((s, i) => (
          <a key={s.id} href={`#${s.id}`} aria-label={s.name} aria-current={i === scene ? "true" : undefined} title={s.name} />
        ))}
      </nav>

      <main>
        <section id="top" data-scene className="scene" style={auraStyle("clay")}>
          <div className="scene-text">
            <h1>The Quran, to read and to keep.</h1>
            <p>Read every surah with its meaning, hear it recited, and learn it by heart. It is free, and you need no account.</p>
            <div className="scene-acts">
              <Go href={last ? inSurahHref(last) : surahHref(1)}>{last ? `Continue at ${SURAHS[+last.split(":")[0] - 1].name}` : "Start reading"}</Go>
              <Link href="/mushaf" className="chip">Open the mushaf</Link>
            </div>
          </div>
          <div className="scene-figure" data-slot>
            <Link href={surahHref(surah + 1)} prefetch={false} data-heart className="heart-round heart-ring" aria-label={`Surah ${SURAHS[surah].name}`}>
              <DotNumber text={`${surah + 1}`} height={30} />
              <span key={surah} lang="ar" className="arabic heart-name">{SURAHS[surah].arabic}</span>
              <b>{SURAHS[surah].name}</b>
              <small>{SURAHS[surah].meaning}, {SURAHS[surah].ayahs} ayahs</small>
            </Link>
            <p className="ring-key">
              A ray for each surah<span className="max-sm:hidden">, as long as its ayahs</span>. <span className="whitespace-nowrap"><i className="key-makkan" /> Makkan</span> <span className="whitespace-nowrap"><i className="key-madinan" /> Madinan</span>
            </p>
          </div>
        </section>

        <Chapter id="mushaf" aura="sky" title="The same page, every time." text="Fifteen lines, ending where the lines of the Madinah mushaf end, so that an ayah keeps its place on the page and in your memory. Press a tab to turn to its juz." act={<Go href="/mushaf">Open the mushaf</Go>}>
          <LivePage />
        </Chapter>

        <Chapter id="words" aura="sage" title="Know what each word says." text="Press a word for its meaning in Malayalam. Under it is the whole ayah, in English and in Malayalam." act={<Go href="/learn">Learn the words</Go>}>
          <Words words={words} ayah={ayah} />
        </Chapter>

        <Chapter id="similar" aura="orchid" title="Two ayahs, one word apart." text={`The first is about Yusuf, the second about Musa, and only the second has the word that is marked. There are ${pairs} pairs like these to practise, so that one does not lead you into the other.`} act={<Go href="/mushtabihat">Practise similar verses</Go>}>
          <div className="twins">
            <span data-heart className="twins-light" />
            {pair.map((p) => (
              <Link key={p.surah} href={surahHref(p.surah, p.ayah)} prefetch={false} className="glass-card springy">
                <span className="flex items-baseline justify-between gap-3">
                  <b>{SURAHS[p.surah - 1].name}</b>
                  <small className="tabular-nums">{p.surah}:{p.ayah}</small>
                </span>
                <span lang="ar" className="arabic">
                  {p.words.map((w, i) => <span key={i}>{w.only ? <mark>{w.text}</mark> : w.text} </span>)}
                </span>
              </Link>
            ))}
          </div>
        </Chapter>

        <Chapter id="listen" aura="sky" title="Hear it until it stays." text="Choose a voice and press play. Repeat an ayah as often as you need, slow it down, or let the surah go on." act={<Voices />}>
          <Recite />
        </Chapter>

        <section id="begin" data-scene className="scene scene-last" style={auraStyle("clay")}>
          <span data-slot className="sun-slot" />
          <span data-heart className="sun" />
          <h2>Where will you begin?</h2>
          <ul>
            {STARTS.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="glass-card springy">
                  <Bead icon={s.icon} size={46} />
                  <b>{s.name}</b>
                  <small>{s.note}</small>
                </Link>
              </li>
            ))}
          </ul>
          <footer>
            {[["All surahs", HOME], ["Search", "/search"], ["Bookmarks", "/bookmarks"], ["About and sources", "/about"]].map(([name, href]) => (
              <Link key={href} href={href} prefetch={false}>{name}</Link>
            ))}
          </footer>
        </section>
      </main>
    </div>
  );
}

function Go({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="lit-btn springy"><span>{children}</span><Bead icon="arrowRight" /></Link>;
}

function Chapter({ id, aura, title, text, act, children }: { id: string; aura: Scene["aura"]; title: string; text: string; act: ReactNode; children: ReactNode }) {
  return (
    <section id={id} data-scene className="scene" style={auraStyle(aura)}>
      <div className="scene-text">
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="scene-acts">{act}</div>
      </div>
      <div className="scene-figure" data-slot>{children}</div>
    </section>
  );
}

function Words({ words, ayah }: Pick<Props, "words" | "ayah">) {
  const [at, setAt] = useState(words.length - 1);
  return (
    <div data-heart className="words-heart">
      <p lang="ar" dir="rtl" className="arabic">
        {words.map((w, i) => (
          <button key={i} type="button" aria-pressed={i === at} onClick={() => setAt(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setAt(i)}>{w.arabic}</button>
        ))}
      </p>
      <p key={at} lang="ml" className="words-meaning" aria-live="polite">{words[at]?.ml}</p>
      <hr />
      <p>{ayah.en}</p>
      <p lang="ml">{ayah.ml}</p>
    </div>
  );
}

/** The voices there are, and which is heard. */
function Voices() {
  const { reciter, setReciter } = usePlayer();
  return (
    <div role="group" aria-label="Reciter" className="voices">
      {RECITERS.map((r) => (
        <button key={r.id} type="button" className="chip" aria-pressed={r.id === reciter.id} onClick={() => setReciter(r.id)}>{r.name}</button>
      ))}
    </div>
  );
}

function Recite() {
  const { current, playing, toggle, playSurah } = usePlayer();
  const surah = SURAHS[current ? +current.split(":")[0] - 1 : 0];
  return (
    <button type="button" data-heart className="heart-round heart-play" aria-label={playing ? "Pause" : `Play ${surah.name}`} onClick={() => (current ? toggle(current) : playSurah(1))}>
      <Qalam name={playing ? "pause" : "play"} size={58} nuqta="var(--glow)" />
      <b>{surah.name}</b>
      <small className="tabular-nums">{current ? `Ayah ${current.split(":")[1]} of ${surah.ayahs}` : `${surah.ayahs} ayahs`}</small>
    </button>
  );
}
