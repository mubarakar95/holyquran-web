"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Qalam from "@/components/glass/Qalam";
import { LitButton, Spinner } from "@/components/glass/kit";
import { REASONS } from "@/components/site/ReciteBar";
import { markOf } from "@/components/site/ReciteMarks";
import { PASS } from "@/lib/lessons";
import type { LessonAyah } from "@/lib/questions";
import type { Word } from "@/lib/recite";
import { explain, isWord, titleOf } from "@/lib/slips";
import { after, closeTake, loudness, offerTake, startTake, stopTake, useTake, type Take } from "@/lib/take";
import { toArabicDigits } from "@/lib/types";
import { inMushafOf } from "@/lib/word-audio";

export interface Recited {
  words: number;
  clean: number;
  score: number;
}
const nameOf = (ayah: number, at: number) => `${ayah}:${at}`;

/**
 * How much of some ayahs was recited right. A word that was mixed up, left out
 * or never reached was not. How its letters sounded is told, and not counted,
 * since there the checker is less sure. Null where nothing was heard at all,
 * which is a matter of the microphone and not of the reader.
 */
function mark(take: Take, surah: number, ayahs: LessonAyah[]): (Recited & { wrong: Set<string> }) | null {
  const slips = take.mistakes.filter((m) => isWord(m.kind));
  const { furthest } = take;
  if (!furthest && !slips.length) return null;
  const all = ayahs.flatMap((a) => a.words.map((_, i) => ({ name: nameOf(a.number, i), places: inMushafOf(`${surah}:${a.number}`, i + 1).map((word): Word => ({ surah, ayah: a.number, word })) })));
  // A word is sure once the next is heard, and after the last there is none.
  const before = all.at(-2)?.places.at(-1);
  const ended = !!furthest && !!before && after(furthest, before) >= 0;
  const wrong = new Set(
    all
      .filter(({ places }, i) => {
        const reached = furthest && (after(places[0], furthest) <= 0 || (ended && i === all.length - 1));
        return !reached || slips.some((m) => m.kind !== "added_word" && places.some((p) => after(p, m.at) >= 0 && after(p, m.to) <= 0));
      })
      .map(({ name }) => name),
  );
  const extra = slips.filter((m) => m.kind === "added_word").length;
  return { words: all.length, clean: all.length - wrong.size, score: Math.max(0, all.length - wrong.size - extra) / all.length, wrong };
}

/** Ayahs to be recited, which come out of hiding word by word, and what the checker heard. */
export default function ReciteStep({ surah, ayahs, hidden, cue, onDone }: { surah: number; ayahs: LessonAyah[]; hidden: boolean; cue?: LessonAyah; onDone: (r: Recited | null) => void }) {
  const any = useTake();
  const length = ayahs.reduce((n, a) => n + a.words.length, 0);
  const passage = { surah, from: ayahs[0].number, to: ayahs.at(-1)!.number };
  // A take of the page before may still be closing.
  const take = any?.lesson && any.passage.from === passage.from && any.passage.to === passage.to && any.passage.surah === surah ? any : null;
  const ring = useRef<HTMLButtonElement>(null);
  useEffect(() => closeTake, []);
  useEffect(() => loudness.hear((level) => ring.current?.style.setProperty("--level", level.toFixed(2))), []);

  const status = take?.status;
  const result = status === "done" ? mark(take!, surah, ayahs) : null;
  const live = status === "listening";
  const busy = status === "loading" || status === "finishing";
  const sounds = result ? take!.mistakes.filter((m) => !isWord(m.kind)).slice(0, 3) : [];
  const textOf = (at: Word) => ayahs.find((a) => a.number === at.ayah)?.words[at.word - 1];

  const stateOf = (ayah: number, i: number) => {
    if (result) return result.wrong.has(nameOf(ayah, i)) ? "missed" : "said";
    if (!take || status === "asking" || status === "failed" || status === "done") return hidden ? "hidden" : undefined;
    for (const word of inMushafOf(`${surah}:${ayah}`, i + 1)) {
      const found = markOf({ surah, ayah, word }, take, hidden);
      if (found) return found;
    }
    return hidden ? "hidden" : undefined;
  };
  const note = status === "asking" ? "The checker, about 45 MB, is fetched once. Your voice stays on this device."
    : status === "loading" ? (take!.share > 0 && take!.share < 1 ? `Fetching the checker, ${Math.round(take!.share * 100)}%` : "Getting ready")
    : live ? "Listening. Press when you have finished."
    : status === "finishing" ? "Checking"
    : status === "failed" ? REASONS[take!.reason ?? "failed"]
    : status === "done" ? "Nothing was heard. Come closer to the microphone and try again."
    : "Press, then recite";

  return (
    <>
      {cue && <p lang="ar" dir="rtl" className="arabic hifz-cue">{cue.words.join(" ")} <span className="ayah-end">{`\u06dd${toArabicDigits(cue.number)}`}</span></p>}
      <div className="card hifz-said" dir="rtl" lang="ar" data-short={length < 13 || undefined} data-long={length > 34 || undefined}>
        <p className="arabic">
          {ayahs.map((a) => (
            <span key={a.number}>
              {a.words.map((w, i) => {
                const state = stateOf(a.number, i);
                return <span key={i}><span className="hifz-word" data-state={state} aria-hidden={state === "hidden" || undefined}>{w}</span> </span>;
              })}
              <span className="ayah-end">{`\u06dd${toArabicDigits(a.number)}`}</span>{" "}
            </span>
          ))}
        </p>
      </div>
      {result ? (
        <>
          {sounds.length > 0 && (
            <ul className="hifz-hints">
              {sounds.map((m) => <li key={m.id}><span lang="ar" className="arabic">{textOf(m.at)}</span><span><b>{titleOf(m.kind)}</b> {explain(m).text}</span></li>)}
            </ul>
          )}
          <div className="hifz-foot" data-right={result.score >= PASS}>
            <p role="status"><Qalam name={result.score >= PASS ? "check" : "replay"} size={24} nuqta="var(--mid)" /> <span><b>{result.score >= PASS ? "Well recited" : "Some words to go over"}</b> {result.clean} of {result.words} words clean</span></p>
            <button type="button" className="chip" onClick={() => startTake(passage, true)}><Qalam name="mic" size={18} /> Recite again</button>
            <LitButton autoFocus onClick={() => onDone(result)}>Go on</LitButton>
          </div>
        </>
      ) : (
        <div className="hifz-mic">
          <button
            ref={ring}
            type="button"
            className="ai-ring"
            data-live={live || undefined}
            disabled={status === "finishing"}
            aria-label={live ? "Finish reciting" : status === "loading" ? "Stop" : "Start reciting"}
            onClick={() => (live ? stopTake() : status === "loading" ? closeTake() : status === "asking" ? startTake(passage, true) : offerTake(passage, true))}
          >
            {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--i": i, "--k": 1 - Math.abs(i - 5.5) / 7 } as CSSProperties} />)}
            <span>{busy ? <Spinner label={note} /> : <Qalam name={live ? "stop" : "mic"} size={28} nuqta="var(--glow)" />}</span>
          </button>
          <p role="status">{note}</p>
          {status === "asking" && <LitButton icon="mic" onClick={() => startTake(passage, true)}>Start</LitButton>}
          {!live && !busy && <button type="button" className="chip" onClick={() => onDone(null)}>I can&apos;t recite now</button>}
        </div>
      )}
    </>
  );
}
