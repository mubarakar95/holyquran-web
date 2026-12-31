"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import Qalam from "@/components/glass/Qalam";
import { urlOf, usePlayer } from "@/components/site/Player";
import { inSurahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import { loadTexts } from "@/lib/texts";
import { RECITERS } from "@/lib/types";
import type { Court } from "./palace/court";
import { useScene } from "./palace/useScene";
import { loudAt, loudness } from "./palace/voice";

/** The ayahs of some surahs, each with its meaning in English. */
export type Texts = Record<number, [arabic: string, en: string][]>;

const OFTEN = [1, 112, 18, 32, 36, 55, 56, 67];

/** The water court. Every voice is a lantern on the pool, and the water moves with the one that is heard. */
export default function Voices({ full, shown, texts: given }: { full: boolean; shown: boolean; texts: Texts }) {
  const { current, playing, toggle, playSurah, reciter, setReciter, repeat, setRepeat, heard, audio } = usePlayer();
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [texts, setTexts] = useState(given);
  /** The surah that is ready to be heard, before one is. */
  const [ready, setReady] = useState(1);
  /** The lantern that the hand is over. */
  const [over, setOver] = useState(-1);
  const chosen = RECITERS.indexOf(reciter);
  const first = useRef(chosen);
  useEffect(() => {
    first.current = chosen;
  }, [chosen]);

  const make = useCallback(async (view: HTMLCanvasElement): Promise<Court> => {
    const { court } = await import("./palace/court");
    return court(view, {
      many: RECITERS.length,
      chosen: first.current,
      name: (x, y, on) => {
        const { style } = label.current!;
        style.setProperty("--at", `${x.toFixed(1)}px ${y.toFixed(1)}px`);
        style.setProperty("--on", on.toFixed(3));
      },
    });
  }, []);
  const { state, inside, live } = useScene({ scene: root, canvas, full, wanted: shown && near, make, half: 0.3 });

  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      setNear(true);
    }, { rootMargin: "150%" });
    seen.observe(root.current!);
    return () => seen.disconnect();
  }, []);

  const [surah, ayah] = current ? current.split(":").map(Number) : [ready, 1];
  const here = SURAHS[surah - 1];
  const said = texts[surah]?.[ayah - 1];
  useEffect(() => {
    if (!near || texts[surah]) return;
    let gone = false;
    Promise.all([loadTexts("ar"), loadTexts("en")])
      .then(([ar, en]) => gone || setTexts((was) => ({ ...was, [surah]: ar[surah - 1].map((a, i) => [a, en[surah - 1][i]]) })))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [near, surah, texts]);

  // The lanterns and the water go along with the player.
  useEffect(() => {
    live.current?.choose(chosen);
    const [row, on] = [list.current!, list.current!.children[chosen] as HTMLElement];
    const to = { left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, top: on.offsetTop - (row.clientHeight - on.offsetHeight) / 2 };
    row.scrollTo({ ...to, behavior: full ? "smooth" : "auto" });
  }, [chosen, full, live, state]);
  useEffect(() => live.current?.keep(heard), [heard, live, state]);
  useEffect(() => live.current?.point(over), [over, live, state]);
  useEffect(() => {
    const it = live.current;
    if (!it || !playing || !current || !full || !inside) return;
    let loud: Float32Array | null = null;
    let gone = false;
    const thrifty = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!thrifty) loudness(urlOf(current, reciter)).then((got) => gone || (loud = got));
    it.hear(() => {
      const at = audio()?.currentTime ?? 0;
      // Until it is measured the water swells by itself.
      return loud ? loudAt(loud, at) : at ? 0.4 + 0.25 * Math.sin(at * 2.6) : 0;
    });
    return () => {
      gone = true;
      it.hear(null);
    };
  }, [playing, current, reciter, full, inside, audio, live, state]);

  const play = () => (current ? toggle(current) : playSurah(surah));
  const spot = (e: MouseEvent | PointerEvent) => {
    const { left, top } = canvas.current!.getBoundingClientRect();
    return [e.clientX - left, e.clientY - top] as const;
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (full) live.current?.touch(...spot(e));
    setOver(inside ? live.current?.at(...spot(e)) ?? -1 : -1);
  };
  const press = (e: MouseEvent) => {
    if (full) live.current?.touch(...spot(e), 3);
    const voice = inside ? live.current?.at(...spot(e)) ?? -1 : -1;
    if (voice === chosen) play();
    else if (voice >= 0) setReciter(RECITERS[voice].id);
  };
  const other = over >= 0 && over !== chosen;

  return (
    <section ref={root} className="scene scene-voices" data-track data-state={state}>
      <div className="scene-view">
        {/* By day and by night. The one that the theme hides is never loaded. */}
        {["day", "night"].map((t) => <Image key={t} src={`/landing/court/${t}.webp`} alt="" fill sizes="100vw" loading={near ? "eager" : "lazy"} className={`front-still by-${t}`} draggable={false} />)}
        {/* A shorter way for a hand. The list of voices and the button do the same. */}
        <canvas ref={canvas} aria-hidden className="front-live" data-over={over >= 0 || undefined} onPointerMove={move} onPointerLeave={() => setOver(-1)} onClick={press} />

        <div className="voices-first">
          <h2>Hear it until <br />it stays.</h2>
          <p>Ten recitations, a lantern for each. Choose one, repeat an ayah as often as you need, and watch the water keep count.</p>
        </div>

        <div className="voices-second" inert={!inside}>
          <div ref={label} className="voices-name" data-other={other || undefined}>
            <button type="button" className="glass-card" onClick={play} tabIndex={-1} aria-hidden>
              {!other && <Qalam name={playing ? "pause" : "play"} size={18} nuqta="var(--glow)" />}
              {RECITERS[other ? over : chosen].name}
            </button>
          </div>

          <div className="voices-now glass-card">
            <div className="voices-head">
              <button type="button" className="play-btn springy" aria-label={playing ? "Pause" : `Play ${here.name}`} onClick={play}><Qalam name={playing ? "pause" : "play"} size={24} nuqta="var(--glow)" /></button>
              <span><b>{here.name}</b><small className="tabular-nums">Ayah {ayah} of {here.ayahs}</small></span>
              <button type="button" className="chip voices-again" aria-pressed={repeat} aria-label="Repeat this ayah" onClick={() => setRepeat(!repeat)}>
                <Qalam name={repeat ? "repeatOne" : "repeat"} size={19} nuqta="var(--mid)" /><b>Repeat</b>
              </button>
            </div>
            <Link href={inSurahHref(`${surah}:${ayah}`)} prefetch={false} className="voices-ayah">
              {said && <><span lang="ar" className="arabic">{said[0]}</span><small>{said[1]}</small></>}
            </Link>
            <p className="voices-count" aria-live="polite">
              <span aria-hidden>{Array.from({ length: 7 }, (_, i) => <i key={i} data-on={i < heard || undefined} />)}</span>
              {heard ? `Heard ${heard === 1 ? "once" : heard === 2 ? "twice" : `${heard} times`}` : repeat ? "Each time leaves a ring on the water" : "Turn on Repeat to keep count"}
            </p>
            <div role="group" aria-label="Choose a surah" className="voices-surahs">
              {OFTEN.map((id) => <button key={id} type="button" aria-pressed={id === surah} onClick={() => (id === surah ? play() : (setReady(id), playSurah(id)))}>{SURAHS[id - 1].name}</button>)}
            </div>
          </div>

          <div className="voices-all glass-card">
            <b>Ten recitations</b>
            <div ref={list} role="group" aria-label="Reciter">
              {RECITERS.map((r, i) => (
                <button key={r.id} type="button" aria-pressed={i === chosen} onClick={() => setReciter(r.id)} onPointerEnter={(e) => e.pointerType === "mouse" && setOver(i)} onPointerLeave={() => setOver(-1)}><i aria-hidden />{r.name}</button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
