"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IconButton, LitButton, Spinner } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import { auraOfSurah, auraStyle } from "@/lib/aura";
import { inMushaf, turnTo } from "@/lib/mushaf";
import { pageOfAyah } from "@/lib/pages";
import type { Mistake, MistakeKind, Reason } from "@/lib/recite";
import { SURAHS } from "@/lib/surahs";
import { closeTake, isOpen, loudness, nameOf, setHidden, startTake, stopTake, useHidden, useTake } from "@/lib/take";
import { usePlayer } from "./Player";
import ReciteMarks, { follow } from "./ReciteMarks";

const KINDS: Record<MistakeKind, string> = {
  wrong_word: "Different word",
  omitted_word: "Left out",
  added_word: "Extra word",
  skipped_passage: "Passage skipped",
};
const REASONS: Record<Reason, string> = {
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
      {take && !book && <ReciteBar className="site-player" />}
    </>
  );
}

export function ReciteBar({ className = "" }: { className?: string }) {
  const take = useTake();
  const hide = useHidden();
  const [open, setOpen] = useState(false);
  const orb = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    loudness.hear = (level) => orb.current?.style.setProperty("--level", level.toFixed(2));
    return () => {
      loudness.hear = null;
    };
  }, []);

  if (!take) return null;
  const { passage, status, mistakes, current, furthest } = take;
  const surah = SURAHS[passage.surah - 1];
  const where = passage.from === passage.to ? `${surah.name} ${surah.id}:${passage.from}` : `${surah.name} ${surah.id}:${passage.from} to ${passage.to}`;
  const over = status === "done" || status === "failed";
  const review = status === "done" && mistakes.length > 0;

  const [title, detail] = {
    asking: ["Recite, and each word is checked", "The first time, about 45 MB is fetched. Your voice stays on this device"],
    loading: ["Getting ready", take.share > 0 && take.share < 1 ? `Fetching the checker, ${Math.round(take.share * 100)}%` : "It takes a moment"],
    listening: current ? ["Listening", mistakes.length ? count(mistakes.length) : `${surah.name} ${current.surah}:${current.ayah}`] : ["Recite now", where],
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
                setOpen(false);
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
        <button type="button" className={`chip ${open ? "on" : ""}`} aria-expanded={open} onClick={() => setOpen(!open)}>
          Review
        </button>
      )}
      <IconButton icon="close" size={19} label="Close the recitation check" onClick={closeTake} />
      {review && open && <Review mistakes={mistakes} onGo={() => setOpen(false)} />}
    </section>
  );
}

/** The places to look at again. */
function Review({ mistakes, onGo }: { mistakes: Mistake[]; onGo: () => void }) {
  const go = ({ at }: Mistake) => {
    onGo();
    if (!turnTo(pageOfAyah(at.surah, at.ayah))) follow(nameOf(at));
  };
  return (
    <div className="recite-review">
      <ul className="scrolls">
        {mistakes.map((m) => (
          <li key={m.id}>
            <button type="button" className="row" onClick={() => go(m)}>
              <i data-kind={m.kind} />
              <span className="flex-1">{KINDS[m.kind]}</span>
              <span className="tabular-nums text-[var(--muted)]">{placeOf(m)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function placeOf({ at, to }: Mistake) {
  const ayah = `${at.surah}:${at.ayah}`;
  if (nameOf(at) === nameOf(to)) return `${ayah}, word ${at.word}`;
  if (at.ayah === to.ayah) return `${ayah}, words ${at.word} to ${to.word}`;
  return `${ayah} to ${to.surah}:${to.ayah}`;
}
