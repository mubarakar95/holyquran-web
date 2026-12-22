"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Problem from "@/components/glass/Problem";
import { Spinner } from "@/components/glass/kit";
import { findSurahs, scriptOf, searchTexts, surahHref, type Script } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import { loadTexts } from "@/lib/texts";
import { EDITIONS } from "@/lib/translations";
import SearchBox from "./SearchBox";
import { SurahLink } from "./SurahBrowser";

const STEP = 50;

export default function SearchResults() {
  const query = useSearchParams().get("q")?.trim() ?? "";
  // A new search starts from the top again.
  return (
    <>
      <SearchBox key={`box ${query}`} large initial={query} className="relative z-10 mb-6" />
      {query && <Results key={query} query={query} />}
    </>
  );
}

function Results({ query }: { query: string }) {
  const script = scriptOf(query);
  const [texts, setTexts] = useState<string[][] | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(STEP);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let left = false;
    loadTexts(script).then(
      (t) => !left && setTexts(t),
      () => !left && setFailed(true),
    );
    return () => {
      left = true;
    };
  }, [script, tries]);

  const hits = useMemo(() => (texts ? searchTexts(texts, query, script) : []), [texts, query, script]);
  const surahs = findSurahs(query).slice(0, 4);

  return (
    <>
      {surahs.length > 0 && (
        <section aria-label="Surahs" className="mb-6 grid gap-2 sm:grid-cols-2">
          {surahs.map((s) => <SurahLink key={s.id} surah={s} />)}
        </section>
      )}

      {failed ? (
        <Problem icon="warn" text="The text could not be loaded. Check your connection.">
          <button type="button" className="chip" onClick={() => { setFailed(false); setTries(tries + 1); }}>Try again</button>
        </Problem>
      ) : !texts ? (
        <p className="flex justify-center py-16"><Spinner label="Searching" /></p>
      ) : (
        <section aria-label="Ayahs">
          <p role="status" className="mb-3 px-1 text-[14px] text-[var(--muted)] tabular-nums">
            {hits.length === 1 ? "1 ayah" : `${hits.length.toLocaleString("en")} ayahs`} in {script === "ar" ? "the Arabic text" : `the ${EDITIONS[script].name} translation`}
          </p>
          {hits.length > 0 ? (
            <ol className="space-y-2">
              {hits.slice(0, shown).map((h) => (
                <li key={`${h.surah}:${h.ayah}`}>
                  <Link href={surahHref(h.surah, h.ayah)} prefetch={false} className="card block p-4">
                    <span className="mb-1 block text-[14px] font-semibold tabular-nums">{SURAHS[h.surah - 1].name} {h.surah}:{h.ayah}</span>
                    <Found script={script} text={h.text} from={h.from} to={h.to} />
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-10 text-center text-[15px] text-[var(--muted)]">
              Try fewer letters or another spelling. You can search in Arabic, English or Malayalam.
            </p>
          )}
          {hits.length > shown && (
            <p className="mt-4 text-center"><button type="button" className="chip" onClick={() => setShown(shown + STEP)}>Show more</button></p>
          )}
        </section>
      )}
    </>
  );
}

function Found({ script, text, from, to }: { script: Script; text: string; from: number; to: number }) {
  return (
    <span lang={script} className={script === "ar" ? "arabic verse block !text-[24px]" : "block text-[16px] leading-relaxed"}>
      {text.slice(0, from)}
      <mark className="found text-inherit">{text.slice(from, to)}</mark>
      {text.slice(to)}
    </span>
  );
}
