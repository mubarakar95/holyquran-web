"use client";

import Link from "next/link";
import Qalam from "@/components/glass/Qalam";
import { auraOfSurah, auraStyle } from "@/lib/aura";
import { surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import { usePlayer } from "./Player";

const OFTEN = [1, 18, 32, 36, 55, 56, 67, 112];

/** A shelf of surahs often listened to, that play from here. */
export default function Listen({ className = "" }: { className?: string }) {
  const { current, playing, toggle, playSurah, reciter } = usePlayer();
  return (
    <section aria-label="Listen" className={`card panel ${className}`}>
      <div className="panel-head">
        <h2>Listen</h2>
        <p className="truncate text-[13px] text-[var(--muted)]">{reciter.name}</p>
      </div>
      <ul className="shelf">
        {OFTEN.map((id) => {
          const s = SURAHS[id - 1];
          const here = current?.split(":")[0] === `${id}`;
          return (
            <li key={id} className={`listen ${here ? "here" : ""}`} style={auraStyle(auraOfSurah(id))}>
              <button
                type="button"
                className="bead springy h-10 w-10 cursor-pointer"
                aria-label={here && playing ? `Pause ${s.name}` : `Play ${s.name}`}
                onClick={() => (here && current ? toggle(current) : playSurah(id))}
              >
                <Qalam name={here && playing ? "pause" : "play"} size={20} nuqta="var(--mid)" />
              </button>
              <Link href={surahHref(id)} prefetch={false} className="min-w-0">
                <span lang="ar" className="arabic block text-[21px] leading-[1.45]">{s.arabic}</span>
                <span className="block truncate text-[13px] font-semibold tracking-tight">{s.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
