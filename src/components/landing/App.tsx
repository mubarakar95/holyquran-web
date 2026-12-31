"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { MANY } from "@/lib/languages";
import { RECITERS } from "@/lib/types";
import Download from "./Download";
import { useNear } from "./palace/useScene";

const THEMES = ["light", "creme", "dark"];
/** What the phone in the middle shows, one after another, and what is said of it. */
const SCREENS: { of: string; icon: QalamName; name: string }[] = [
  { of: "/landing/app/mushaf", icon: "mic", name: "Recite, and be checked" },
  { of: "/landing/hifz/lessons", icon: "ornament", name: "Today’s lessons" },
  { of: "/landing/app/words", icon: "headphones", name: `${RECITERS.length} reciters` },
];
/** And what goes with it. */
const MORE: [QalamName, string][] = [["globe", `${MANY} languages`], ["download", "Recitations kept offline"]];
const STAYS = 4200;

/** The garden gate. The app stands in it, on three phones, to be taken along. */
export default function App({ full, shown }: { full: boolean; shown: boolean }) {
  const root = useRef<HTMLElement>(null);
  const near = useNear(root);
  const [at, setAt] = useState(0);
  const [inside, setInside] = useState(false);

  useEffect(() => {
    const here = new IntersectionObserver(([e]) => setInside(e.isIntersecting), { rootMargin: "-30%" });
    here.observe(root.current!);
    return () => here.disconnect();
  }, []);
  useEffect(() => {
    if (!inside || !full || !shown) return;
    const next = setInterval(() => document.hidden || setAt((n) => (n + 1) % SCREENS.length), STAYS);
    return () => clearInterval(next);
  }, [inside, full, shown]);

  const phone = (place: string, of: string[], on = 0) => (
    <span className={`app-phone ${place}`}>
      {Array.from({ length: 6 }, (_, i) => <i key={i} className="app-side" style={{ "--n": i } as CSSProperties} />)}
      <span className="phone-glass">
        {near && of.map((s, i) => (
          <span key={s} className="phone-screen" data-on={i === on || undefined}>
            {THEMES.map((t) => <Image key={t} src={`${s}-${t}.webp`} alt="" fill sizes="420px" className={`in-${t}`} draggable={false} />)}
          </span>
        ))}
        <span className="phone-top"><b>9:41</b><i /><em /></span>
      </span>
    </span>
  );

  return (
    <section ref={root} className="scene scene-app" data-place="garden" data-track>
      <div className="scene-view">
        <div className="app-ground">
          {["day", "night"].map((t) => <Image key={t} src={`/landing/garden-${t}.webp`} alt="" fill sizes="(min-width: 1024px) 130vw, 180vh" loading={near ? "eager" : "lazy"} className={`by-${t}`} draggable={false} />)}
        </div>
        {full && <div aria-hidden className="app-petals">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--i": i, left: `${(i * 37) % 100}%` } as CSSProperties} />)}</div>}

        <div aria-hidden className="app-phones">
          {phone("app-left", ["/landing/app/plan"])}
          {phone("app-right", ["/landing/app/path"])}
          {phone("app-mid", SCREENS.map((s) => s.of), at)}
          <span key={at} className="app-tag"><i><Qalam name={SCREENS[at].icon} size={20} /></i>{SCREENS[at].name}</span>
          {MORE.map(([icon, name], i) => <span key={name} className={`app-tag app-tag-${i}`}><i><Qalam name={icon} size={20} /></i>{name}</span>)}
        </div>

        <div className="say app-say" inert={!inside}>
          <h2>Take it <br />with you.</h2>
          <p>The mushaf, your hifz and every recitation, in your pocket. Free, and no account needed to read or listen.</p>
          <Download />
        </div>
      </div>
    </section>
  );
}
