"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import AuraCard from "@/components/glass/AuraCard";
import DotNumber from "@/components/glass/DotNumber";
import { Bead } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import Sky from "@/components/glass/Sky";
import { usePlayer } from "@/components/site/Player";
import SearchBox from "@/components/site/SearchBox";
import { auraOfSurah, auraStyle } from "@/lib/aura";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import Phone, { SCREENS } from "./Phone";

/** Surahs that are often opened. */
const OFTEN = [18, 36, 55, 56, 67, 112];
/** landing.css fills the line under the name for as long. */
const STAYS = 4600;

/** The first screen, laid out as the site is: panes on a sky, which turns to the colour of what is on the phone. */
export default function Front({ moves }: { moves: boolean }) {
  const [at, setAt] = useState(0);
  const [chosen, setChosen] = useState(false);
  const last = useLastRead();
  const { current, playing, toggle, playSurah } = usePlayer();
  const runs = moves && !chosen;
  useEffect(() => {
    if (!runs) return;
    const turn = setInterval(() => document.hidden || setAt((n) => (n + 1) % SCREENS.length), STAYS);
    return () => clearInterval(turn);
  }, [runs]);

  const { aura } = SCREENS[at];
  const heard = current?.split(":")[0] === "1";
  return (
    <section className="scene scene-front" data-track style={auraStyle(aura)}>
      <div className="scene-view">
        <Sky aura={aura} />
        <div className="front">
          <div className="front-say card">
            <h1>The Quran, <br />made easy.</h1>
            <p>Read an ayah with its meaning, hear it recited, learn its words, and keep it by heart.</p>
            <div className="front-go">
              <SearchBox large />
              <Link href={last ? inSurahHref(last) : surahHref(1)} className="lit-btn springy"><span>{last ? `Continue at ${SURAHS[+last.split(":")[0] - 1].name}` : "Start reading"}</span><Bead icon="arrowRight" /></Link>
            </div>
            <nav aria-label="Often read" className="front-often">
              {OFTEN.map((id) => (
                <AuraCard key={id} aura={auraOfSurah(id)} radius={22} href={surahHref(id)}>
                  <span lang="ar" className="arabic">{SURAHS[id - 1].arabic}</span>
                  <span className="front-name"><b>{SURAHS[id - 1].name}</b><small>{SURAHS[id - 1].ayahs} ayahs</small></span>
                </AuraCard>
              ))}
            </nav>
          </div>

          <div className="front-stage card">
            {/* By day and by night. The one that the theme hides is never loaded. */}
            {["day", "night"].map((t) => <Image key={t} src={`/landing/gate-${t}.webp`} alt="" fill sizes="(max-width: 1023px) 180vw, 1400px" className={`picture by-${t}`} draggable={false} />)}
            <Phone at={at} />
            <div role="group" aria-label="On the phone" className="front-tabs glass" data-runs={runs || undefined}>
              {SCREENS.map((s, i) => (
                <button key={s.id} type="button" aria-pressed={i === at} onClick={() => {
                  setChosen(true);
                  setAt(i);
                }}>
                  <Qalam name={s.icon} size={20} /><span>{s.name}</span>
                </button>
              ))}
            </div>
          </div>

          <AuraCard aura="clay" core={{ at: [0.5, 0.36], share: [0.36, 0.42] }} radius={28} href={surahHref(112)} className="front-recite">
            <span aria-hidden className="front-voice">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span>
            <span className="front-foot"><span><b>Recite</b><small>It listens, and marks a word you miss</small></span><Bead icon="mic" size={46} /></span>
          </AuraCard>
          <button type="button" className="front-hear card" style={auraStyle("clay")} onClick={() => (heard && current ? toggle(current) : playSurah(1))}>
            <span lang="ar" className="arabic">{SURAHS[0].arabic}</span>
            <span className="front-foot"><span><b>{heard && playing ? "Playing" : "Hear"}</b><small>{SURAHS[0].name}, {SURAHS[0].ayahs} ayahs</small></span><Bead icon={heard && playing ? "pause" : "play"} size={46} /></span>
          </button>
          <Link href="/mushaf" className="front-pages card">
            <DotNumber text="604" height={44} />
            <span className="front-foot"><span><b>Pages</b><small>As the mushaf is printed</small></span><Bead icon="mushaf" size={46} /></span>
          </Link>
        </div>
      </div>
    </section>
  );
}
