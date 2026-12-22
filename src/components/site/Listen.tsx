"use client";

import Link from "next/link";
import Qalam from "@/components/glass/Qalam";
import { auraOfSurah, auraStyle } from "@/lib/aura";
import { surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import { usePlayer } from "./Player";

const OFTEN = [1, 18, 32, 36, 55, 56, 67, 112];

/** Surahs often listened to, that play from here. */
export default function Listen() {
  const { current, playing, toggle, playSurah, reciter } = usePlayer();
  return (
    <section aria-label="Listen" className="mt-9">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 px-1">
        <h2 className="section-title">Listen</h2>
        <p className="text-[14px] text-[var(--muted)]">Recited by {reciter.name}</p>
      </div>
      <ul className="grid grid-cols-2 gap-2 md:grid-cols-4 2xl:grid-cols-8">
        {OFTEN.map((id) => {
          const s = SURAHS[id - 1];
          const here = current?.split(":")[0] === `${id}`;
          return (
            <li key={id} className={`card listen ${here ? "here" : ""}`} style={auraStyle(auraOfSurah(id))}>
              <Link href={surahHref(id)} prefetch={false} className="block">
                <span lang="ar" className="arabic block text-[30px] leading-[1.7]">{s.arabic}</span>
                <span className="block truncate text-[15px] font-bold tracking-tight">{s.name}</span>
                <span className="block truncate text-[13px] text-[var(--muted)]">{s.meaning}</span>
              </Link>
              <button
                type="button"
                className="bead springy absolute top-3 left-3 h-11 w-11 cursor-pointer"
                aria-label={here && playing ? `Pause ${s.name}` : `Play ${s.name}`}
                onClick={() => (here && current ? toggle(current) : playSurah(id))}
              >
                <Qalam name={here && playing ? "pause" : "play"} size={22} nuqta="var(--mid)" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
