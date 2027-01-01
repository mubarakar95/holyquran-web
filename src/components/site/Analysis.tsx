"use client";

import { Fragment, useMemo, useState } from "react";
import DotNumber from "@/components/glass/DotNumber";
import Qalam from "@/components/glass/Qalam";
import { auraOfSurah, auraStyle } from "@/lib/aura";
import { turnTo } from "@/lib/mushaf";
import { pageOfAyah } from "@/lib/pages";
import type { Mistake, Word } from "@/lib/recite";
import { explain, isWord, measured, RULES, SKILLS, skillOf, titleOf } from "@/lib/slips";
import { toArabicDigits } from "@/lib/types";
import { after, nameOf, type Take } from "@/lib/take";
import { follow } from "./ReciteMarks";

const placeOf = ({ at, to }: Mistake) => {
  const ayah = `${at.surah}:${at.ayah}`;
  if (nameOf(at) === nameOf(to)) return `${ayah}, word ${at.word}`;
  if (at.ayah === to.ayah) return `${ayah}, words ${at.word} to ${to.word}`;
  return `${ayah} to ${to.surah}:${to.ayah}`;
};

/** A recitation once it is over, word by word: what was clear, what was not, and why. */
export default function Analysis({ take, onGo }: { take: Take; onGo: () => void }) {
  const { words, mistakes } = take;
  const slipsOf = useMemo(() => {
    const all = new Map<string, Mistake[]>();
    for (const { at } of words) {
      const own = mistakes.filter((m) => after(at, m.at) >= 0 && after(at, m.to) <= 0);
      if (own.length) all.set(nameOf(at), own);
    }
    return all;
  }, [words, mistakes]);
  const [picked, setPicked] = useState<string | null>(() => [...slipsOf.keys()][0] ?? null);
  const word = words.find((w) => nameOf(w.at) === picked);
  const own = (picked && slipsOf.get(picked)) || [];
  const clear = words.filter((w) => !w.unsure && !slipsOf.has(nameOf(w.at))).length;
  const unsure = words.filter((w) => w.unsure && !slipsOf.has(nameOf(w.at))).length;
  const found = SKILLS.map((s) => ({ ...s, n: mistakes.filter((m) => skillOf(m.kind) === s.id).length })).filter((s) => s.n);

  const go = (at: Word) => {
    onGo();
    if (!turnTo(pageOfAyah(at.surah, at.ayah))) follow(nameOf(at));
  };
  const markOf = (name: string, hazy?: true) => {
    const slips = slipsOf.get(name);
    if (!slips) return hazy ? "unsure" : "clear";
    return slips.some((m) => m.kind === "wrong_word" || m.kind === "added_word") ? "wrong" : slips.some((m) => isWord(m.kind)) ? "missed" : "sound";
  };

  return (
    <div className="analysis" style={auraStyle(auraOfSurah(words[0].at.surah))} role="region" aria-label="Your recitation, word by word">
      <header>
        <DotNumber text={`${clear}`} height={38} />
        <p><b>of {words.length} words clear</b>{unsure > 0 && <span>{unsure} not clear enough to judge</span>}</p>
        <ul aria-label="Slips by kind">
          {found.map((s) => <li key={s.id}>{s.name}<b>{s.n}</b></li>)}
        </ul>
      </header>
      <div className="analysis-words scrolls" dir="rtl" lang="ar">
        {words.map((w, i) => {
          const name = nameOf(w.at);
          return (
            <Fragment key={name}>
              <button type="button" className="arabic" data-mark={markOf(name, w.unsure)} aria-pressed={name === picked} onClick={() => setPicked(name)}>{w.text}</button>
              {words[i + 1]?.at.ayah !== w.at.ayah && <span className="arabic ayah-end" aria-hidden>{`\u06dd${toArabicDigits(w.at.ayah)}`}</span>}
            </Fragment>
          );
        })}
      </div>
      <div className="analysis-word" aria-live="polite">
        {word ? (
          <>
            <p lang="ar" dir="rtl" className="arabic">{word.text}</p>
            <div className="min-w-0 flex-1">
              {own.length ? (
                own.slice(0, 3).map((m) => {
                  const { text, tip } = explain(m);
                  return <p key={m.id}><b>{titleOf(m.kind)}</b> {text}{tip && <span>{tip}</span>}</p>;
                })
              ) : (
                <p><b>{word.unsure ? "Not sure" : "Clear"}</b> {word.unsure ? "It was heard too unclearly to judge. Recite it again, a little closer." : "No slip was heard in this word."}</p>
              )}
              {word.held && !word.unsure && !own.length && <p>{measured(word.held, word.rules)}</p>}
              {word.rules.length > 0 && <ul aria-label="Rules in this word">{word.rules.map((r) => <li key={r}>{RULES[r]}</li>)}</ul>}
            </div>
            <button type="button" className="chip" title={own[0] ? placeOf(own[0]) : undefined} onClick={() => go(word.at)}><Qalam name="target" size={17} /> Show</button>
          </>
        ) : (
          <p className="flex-1">Press a word to see the rules in it.</p>
        )}
      </div>
    </div>
  );
}
