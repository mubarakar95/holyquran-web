"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IconButton, LitButton, Spinner } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import { auraOfSurah, auraStyle } from "@/lib/aura";
import { inMushaf } from "@/lib/mushaf";
import type { Reason } from "@/lib/recite";
import { SURAHS } from "@/lib/surahs";
import { explain, titleOf } from "@/lib/slips";
import { closeTake, isOpen, loudness, setHidden, startTake, stopTake, useHidden, useTake } from "@/lib/take";
import Analysis from "./Analysis";
import { usePlayer } from "./Player";
import ReciteMarks from "./ReciteMarks";

export const REASONS: Record<Reason, string> = {
  denied: "Allow the microphone for this site, then try again",
  microphone: "No microphone could be used",
  unsupported: "This browser cannot do it. Try a newer one",
  load: "The checker could not be loaded. Are you online?",
  failed: "The checker stopped. Please try again",
};
const count = (n: number) => (n === 0 ? "No mistakes found" : `${n} ${n === 1 ? "place" : "places"} to check`);

/** Under every page, for as long as a recitation is checked. The mushaf gives the bar its own place. */
export default function Recite() {
  const path = usePathname();
  const take = useTake();
  const { playing } = usePlayer();
  const book = inMushaf(path);

  // It belongs to the page it was begun on. The mushaf is one page, whichever is open.
  const page = book ? "mushaf" : path;
  useEffect(() => closeTake, [page]);
  // A reciter who is played would be heard as the reader.
  useEffect(() => {
    if (playing) closeTake();
  }, [playing]);

  return (
    <>
      <ReciteMarks />
      {take && !take.lesson && !book && <ReciteBar className="site-player" />}
    </>
  );
}

export function ReciteBar({ className = "" }: { className?: string }) {
  const take = useTake();
  const hide = useHidden();
  // What was found is shown at once. It is put away by hand.
  const [away, setAway] = useState(false);
  const orb = useRef<HTMLSpanElement>(null);

  useEffect(() => loudness.hear((level) => orb.current?.style.setProperty("--level", level.toFixed(2))), []);

  if (!take) return null;
  const { passage, status, mistakes, current, furthest } = take;
  const surah = SURAHS[passage.surah - 1];
  const where = passage.from === passage.to ? `${surah.name} ${surah.id}:${passage.from}` : `${surah.name} ${surah.id}:${passage.from} to ${passage.to}`;
  const over = status === "done" || status === "failed";
  const review = status === "done" && take.words.length > 0;
  const open = review && !away;
  const latest = mistakes.at(-1);

  const [title, detail] = {
    asking: ["Recite, and each word is checked", "Its letters, vowels and tajweed too. About 45 MB is fetched once, and your voice stays here"],
    loading: ["Getting ready", take.share > 0 && take.share < 1 ? `Fetching the checker, ${Math.round(take.share * 100)}%` : "It takes a moment"],
    listening: current ? latest ? [titleOf(latest.kind), `${latest.at.surah}:${latest.at.ayah}, word ${latest.at.word}. ${explain(latest).text}`] : ["Listening", `${surah.name} ${current.surah}:${current.ayah}`] : ["Recite now", where],
    finishing: ["Checking", "The last words"],
    done: furthest ? [count(mistakes.length), "It can be wrong, so keep reciting to a teacher"] : ["Nothing was recognised", `It listened for ${where}`],
    failed: ["Recitation check", REASONS[take.reason ?? "failed"]],
  }[status];

  return (
    <section aria-label="Recitation check" data-status={status} className={`recite-bar glass ${className}`} style={auraStyle(auraOfSurah(passage.surah))}>
      {status !== "asking" && (
        <span ref={orb} className="recite-orb" data-live={status === "listening" || undefined}>
          {status === "loading" || status === "finishing" ? (
            <Spinner label={title} />
          ) : (
            <button
              type="button"
              className="play-btn springy"
              aria-label={over ? "Recite again" : "Stop"}
              title={over ? "Recite again" : "Stop"}
              onClick={() => {
                setAway(false);
                if (over) startTake(passage);
                else stopTake();
              }}
            >
              <Qalam name={over ? "mic" : "stop"} size={23} nuqta="var(--glow)" />
            </button>
          )}
        </span>
      )}
      <div className="recite-words" role="status">
        <b>{title}</b>
        <span>{detail}</span>
      </div>
      {status === "asking" && <LitButton icon="mic" onClick={() => startTake(passage)}>Start</LitButton>}
      {isOpen(take) && (
        <IconButton
          icon={hide ? "eyeOff" : "eye"}
          label={hide ? "Show the text" : "Hide the text until it is recited"}
          aria-pressed={hide}
          className={hide ? "on" : ""}
          onClick={() => setHidden(!hide)}
        />
      )}
      {review && (
        <button type="button" className={`chip ${open ? "on" : ""}`} aria-expanded={open} onClick={() => setAway(open)}>
          {open ? "Put away" : "Word by word"}
        </button>
      )}
      <IconButton icon="close" size={19} label="Close the recitation check" onClick={closeTake} />
      {open && <Analysis take={take} onGo={() => setAway(true)} />}
    </section>
  );
}
