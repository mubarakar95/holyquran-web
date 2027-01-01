"use client";

import { useEffect, useState } from "react";
import { languageOf } from "@/lib/languages";
import { surahIn, wordsIn, type Word } from "@/lib/meanings";
import { usePrefs } from "@/lib/reading";
import { inMushafOf, ofService, sayWords, useSaid } from "@/lib/word-audio";

/** What a promise came to, with what it was for, so that an old answer is never shown for a new question. */
function useAnswer<T>(about: string | null, ask: () => Promise<T>) {
  const [answer, setAnswer] = useState<{ about: string; value: T | null } | null>(null);
  useEffect(() => {
    if (!about) return;
    let left = false;
    ask().then(
      (value) => left || setAnswer({ about, value }),
      () => left || setAnswer({ about, value: null }),
    );
    return () => {
      left = true;
    };
    // What is asked follows from what it is about.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [about]);
  return answer?.about === about ? answer : null;
}

/** An ayah in the language that the reader chose, if any. */
export function InLanguage({ surah, ayah, named }: { surah: number; ayah: number; named?: boolean }) {
  const language = languageOf(usePrefs().other);
  const answer = useAnswer(language ? `${language.code} ${surah}` : null, () => surahIn(language!, surah));
  if (!language) return null;
  const { code, rtl, name, by } = language;
  const text = (
    <p lang={code} dir={rtl ? "rtl" : "ltr"} data-copy={answer?.value ? "" : undefined} className={`ayah-meaning in-other ${named ? "!mt-0" : ""}`}>
      {answer ? (answer.value?.[ayah - 1] ?? <span lang="en" dir="ltr">This translation could not be loaded.</span>) : "…"}
    </p>
  );
  if (!named) return text;
  return (
    <div>
      <h2 className="mb-1.5 text-[13px] text-[var(--muted)]"><span lang={code}>{name}</span>, {by}</h2>
      {text}
    </div>
  );
}

/** Word by word: in the reader's language where there are meanings in it, in Malayalam for its readers, and else in English. */
export function WordsIn({ surah, ayah, ml }: { surah: number; ayah: number; ml: { arabic: string; ml: string | null; places: number[] }[] | null }) {
  const prefs = usePrefs();
  const language = languageOf(prefs.other);
  const own = !language && prefs.ml && ml;
  const code = language?.words ? language.code : "en";
  const answer = useAnswer(own ? null : `${code} ${surah}:${ayah}`, () => wordsIn(code, surah, ayah));
  const key = `${surah}:${ayah}`;
  const words: (Word & { places: number[] })[] | null | undefined = own
    ? ml.map((w) => ({ arabic: w.arabic, meaning: w.ml ?? "", places: w.places.flatMap((p) => inMushafOf(key, p)) }))
    : answer?.value?.map((w, i) => ({ ...w, places: [ofService(key, i + 1)] }));
  const heard = useSaid();
  const said = own ? "ml" : code;
  return (
    <section className="card panel">
      <div className="panel-head"><h2>Word by word</h2></div>
      {words ? (
        <ul dir="rtl" className="words scrolls">
          {words.map((w, i) => (
            <li key={i} data-said={w.places.some((p) => heard === `${key}:${p}`) || undefined}>
              <button type="button" title="Hear this word" onClick={() => sayWords(key, w.places)}>
              <span lang="ar" className="arabic block text-[27px] leading-[1.9]">{w.arabic}</span>
              <span lang={said} dir={!own && language?.words && language.rtl ? "rtl" : "ltr"} className="block text-[13px] leading-snug [&[dir=rtl]]:leading-loose text-[var(--muted)]">{w.meaning}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 pb-4 text-[14px] text-[var(--muted)]">{answer ? "The meanings could not be loaded. Check your connection." : "…"}</p>
      )}
    </section>
  );
}
