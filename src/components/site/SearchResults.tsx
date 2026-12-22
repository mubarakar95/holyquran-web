"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Problem from "@/components/glass/Problem";
import DotNumber from "@/components/glass/DotNumber";
import { Spinner } from "@/components/glass/kit";
import { findSurahs, scriptOf, searchTexts, surahHref, type Script } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import { loadTexts } from "@/lib/texts";
import { EDITIONS } from "@/lib/translations";
import Ruler from "./Ruler";
import SearchBox from "./SearchBox";
import { SurahLink } from "./SurahBrowser";

const STEP = 50;

export default function SearchResults() {
  const query = useSearchParams().get("q")?.trim() ?? "";
  // A new search starts from the top again.
  return (
    <>
      <SearchBox key={`box ${query}`} large initial={query} className="relative z-10 mb-2" />
      {query ? <Results key={query} query={query} /> : <Ideas />}
    </>
  );
}

const IDEAS: { title: string; note: string; links: [string, string][] }[] = [
  { title: "Go to a place", note: "Name a surah, an ayah, a juz or a page.", links: [["2:255", "/surah/2/255"], ["Ya-Sin", "/surah/36"], ["Juz 30", "/juz/30"], ["Page 50", "/page/50"]] },
  { title: "In English", note: "Any word of Pickthall’s translation.", links: ["mercy", "patience", "straight path", "gardens"].map((q) => [q, `/search?q=${encodeURIComponent(q)}`]) },
  { title: "In Arabic", note: "With or without vowels.", links: ["الصلاة", "الجنة", "موسى", "رب العالمين"].map((q) => [q, `/search?q=${encodeURIComponent(q)}`]) },
  { title: "In Malayalam", note: "Any word of the Malayalam translation.", links: ["കാരുണ്യം", "സ്വര്‍ഗ", "മൂസാ", "നമസ്കാരം"].map((q) => [q, `/search?q=${encodeURIComponent(q)}`]) },
];

function Ideas() {
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {IDEAS.map((idea) => (
        <section key={idea.title} className="card flex min-h-56 flex-col p-5">
          <h2 className="section-title">{idea.title}</h2>
          <p className="mt-1 text-[14px] text-[var(--muted)]">{idea.note}</p>
          <div className="mt-auto flex flex-wrap gap-1.5 pt-6">
            {idea.links.map(([label, href]) => <Link key={href} href={href} className="chip">{label}</Link>)}
          </div>
        </section>
      ))}
    </div>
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
  const [only, setOnly] = useState<number | null>(null);
  const counts = useMemo(() => {
    const n = SURAHS.map(() => 0);
    hits.forEach((h) => n[h.surah - 1]++);
    return n;
  }, [hits]);
  const most = Math.max(1, ...counts);
  const listed = only ? hits.filter((h) => h.surah === only) : hits;
  const surahs = findSurahs(query).slice(0, 4);
  const choose = (surah: number | null) => {
    setOnly(surah);
    setShown(STEP);
  };

  return (
    <>
      {surahs.length > 0 && (
        <section aria-label="Surahs" className="index-grid mb-2">
          {surahs.map((s) => <SurahLink key={s.id} surah={s} />)}
        </section>
      )}

      {failed ? (
        <Problem icon="warn" text="The text could not be loaded. Check your connection.">
          <button type="button" className="chip" onClick={() => { setFailed(false); setTries(tries + 1); }}>Try again</button>
        </Problem>
      ) : !texts ? (
        <p className="flex justify-center py-16"><Spinner label="Searching" /></p>
      ) : hits.length === 0 ? (
        <section aria-label="Ayahs" className="card px-6 py-16 text-center">
          <p role="status" className="section-title">No ayah has “{query}”</p>
          <p className="mt-2 text-[15px] text-[var(--muted)]">Try fewer letters or another spelling. You can search in Arabic, English or Malayalam.</p>
        </section>
      ) : (
        <section aria-label="Ayahs">
          <div className="card mb-2 grid items-end gap-x-10 gap-y-3 p-5 sm:px-6 lg:grid-cols-[auto_1fr]">
            <div role="status">
              <DotNumber text={hits.length.toLocaleString("en")} height={44} />
              <p className="mt-2.5 text-[14px] text-[var(--muted)]">
                {hits.length === 1 ? "ayah" : "ayahs"} in {script === "ar" ? "the Arabic text" : `the ${EDITIONS[script].name} translation`}
              </p>
            </div>
            <Ruler
              label="Where it is found, by surah"
              heights={counts.map((n) => (n ? 0.08 + 0.92 * Math.sqrt(n / most) : 0.03))}
              colour={(i) => (only === null || only === i + 1 ? "var(--mid)" : "var(--track)")}
              here={only ? only - 1 : -1}
              text={(i) => `${SURAHS[i].name}, ${counts[i]} ${counts[i] === 1 ? "ayah" : "ayahs"}`}
              onPick={(i) => counts[i] && choose(only === i + 1 ? null : i + 1)}
            />
          </div>

          <div className="search-page">
            <nav aria-label="Surahs it is found in" className="surah-nav card">
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2.5">
                <button type="button" aria-pressed={only === null} onClick={() => choose(null)}>
                  <span className="flex-1">All surahs</span> <span>{hits.length}</span>
                </button>
                {SURAHS.filter((s) => counts[s.id - 1]).map((s) => (
                  <button type="button" key={s.id} aria-pressed={only === s.id} onClick={() => choose(only === s.id ? null : s.id)}>
                    <span className="flex-1 truncate">{s.name}</span> <span>{counts[s.id - 1]}</span>
                  </button>
                ))}
              </div>
            </nav>
            <div className="min-w-0">
              <ol className="grid gap-2 xl:grid-cols-2">
                {listed.slice(0, shown).map((h) => (
                  <li key={`${h.surah}:${h.ayah}`}>
                    <Link href={surahHref(h.surah, h.ayah)} prefetch={false} className="card springy block h-full p-5">
                      <span className="mb-1.5 block text-[14px] font-semibold tabular-nums">{SURAHS[h.surah - 1].name} {h.surah}:{h.ayah}</span>
                      <Found script={script} text={h.text} from={h.from} to={h.to} />
                    </Link>
                  </li>
                ))}
              </ol>
              {listed.length > shown && (
                <p className="mt-4 text-center"><button type="button" className="chip" onClick={() => setShown(shown + STEP)}>Show more</button></p>
              )}
            </div>
          </div>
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
