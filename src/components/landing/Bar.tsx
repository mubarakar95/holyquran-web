"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Bead } from "@/components/glass/kit";
import Logo from "@/components/site/Logo";
import { usePlaces } from "@/components/site/SiteNav";
import { HOME } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";
import { RECITERS } from "@/lib/types";
import { measures, standing } from "./place";
import { sound, useSound, type Place } from "./sound";
import SoundTip from "./SoundTip";

/** What each place of the page is about. */
const CHAPTERS: [Place, string][] = [
  ["palace", "The mushaf"],
  ["hall", "Thirty juz"],
  ["school", "Hifz"],
  ["court", "Recitation"],
  ["iwan", "AI that listens"],
  ["terrace", "Word by word"],
  ["arches", "Similar verses"],
  ["garden", "The app"],
  ["lake", "Good to know"],
];

export const nameOf = (key: string) => {
  const [s, a] = key.split(":");
  return `${SURAHS[+s - 1].name} ${s}:${a}`;
};

/** The bar: three pieces of glass that float over the page. The middle one tells where the reader is, and opens into the places of the site. */
export default function Bar({ at }: { at: Place }) {
  const mid = useRef<HTMLDivElement>(null);
  const [shut, setShut] = useState(false);
  const [asked, setAsked] = useState(false);
  const heard = useSound();
  // All but the bookmarks, which a newcomer has none of.
  const places = usePlaces().slice(0, 5);
  const told = shut && !asked;
  const here = CHAPTERS.findIndex(([p]) => p === at);

  useEffect(() => {
    const done = measures();
    let was = standing().y;
    const scroll = () => {
      const { y, tall } = standing();
      if (Math.abs(y - was) < 12) return;
      setShut(y > was && y > tall * 0.5);
      was = y;
    };
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      done();
      window.removeEventListener("scroll", scroll);
    };
  }, []);

  // The glass is as wide as what it holds.
  useLayoutEffect(() => {
    const el = mid.current!;
    const fit = () => el.style.setProperty("--w", `${(el.children[told ? 1 : 0] as HTMLElement).offsetWidth}px`);
    fit();
    document.fonts.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [told, here, heard.key, heard.on, heard.reciting]);

  /** Moves the light under the place that is pointed at. */
  const light = (el: HTMLElement | null) => {
    const { style } = mid.current!;
    style.setProperty("--lit", el ? "1" : "0");
    if (!el) return;
    style.setProperty("--x", `${el.offsetLeft}px`);
    style.setProperty("--wide", `${el.offsetWidth}px`);
  };

  return (
    <header className="bar" data-on={heard.on || undefined} data-waits={heard.waits || undefined}>
      <a href="#top" className="bar-glass bar-name wordmark"><Logo /></a>

      <div
        ref={mid}
        className="bar-glass bar-mid"
        data-told={told || undefined}
        onPointerEnter={() => setAsked(true)}
        onPointerLeave={() => (setAsked(false), light(null))}
        onFocus={() => setAsked(true)}
        onBlur={(e) => e.currentTarget.contains(e.relatedTarget) || (setAsked(false), light(null))}
      >
        <nav aria-label="Site" className="bar-places">
          <i aria-hidden className="bar-light" />
          {places.map((p) => <Link key={p.href} href={p.href} onPointerEnter={(e) => light(e.currentTarget)} onFocus={(e) => light(e.currentTarget)}>{p.label}</Link>)}
        </nav>
        <p aria-hidden className="bar-here">
          <b key={at}>{CHAPTERS[here][1]}</b>
          <span className="bar-ticks">{CHAPTERS.map(([p], i) => <i key={p} data-past={i <= here || undefined} />)}</span>
          {heard.on && heard.reciting && <small>{nameOf(heard.key)}</small>}
        </p>
      </div>

      <div className="bar-glass bar-end">
        <button
          type="button"
          data-sound
          data-hears
          className="bar-sound"
          aria-pressed={heard.on || heard.waits}
          aria-label="Recitation and sounds"
          title={heard.on ? `Turn the sound off. ${nameOf(heard.key)}, ${RECITERS[heard.by].name}` : heard.waits ? "The sound begins when you press anywhere" : "Turn the sound on"}
          onClick={() => sound.set(!heard.on)}
        >
          {[0.5, 0.85, 1, 0.7, 0.4].map((k, i) => <i key={i} style={{ "--k": k, "--i": i } as React.CSSProperties} />)}
          {heard.waits && <SoundTip />}
        </button>
        <Link href={HOME} className="lit-btn springy bar-open" aria-label="Open the Quran"><span>Open<em> the Quran</em></span><Bead icon="arrowRight" size={36} /></Link>
      </div>
    </header>
  );
}
