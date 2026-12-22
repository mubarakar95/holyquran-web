"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Problem from "@/components/glass/Problem";
import { Bead, Spinner } from "@/components/glass/kit";
import { useBookmarks } from "@/lib/reading";
import { SURAHS } from "@/lib/surahs";
import { loadTexts } from "@/lib/texts";
import AyahRow from "./AyahRow";

type Loaded = { ar: string[][]; en: string[][]; ml: string[][]; pages: Record<string, number> };

const isAyah = (key: string) => {
  const [s, a] = key.split(":").map(Number);
  return a >= 1 && a <= (SURAHS[s - 1]?.ayahs ?? 0);
};

/** Read in the browser, since that is where they are kept. */
export default function Bookmarks() {
  const keys = useBookmarks().filter(isAyah);
  const [texts, setTexts] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const any = keys.length > 0;

  useEffect(() => {
    if (!any) return;
    Promise.all([loadTexts("ar"), loadTexts("en"), loadTexts("ml"), fetch("/verse-page-map.json").then((r) => r.json())]).then(
      ([ar, en, ml, pages]) => setTexts({ ar, en, ml, pages }),
      () => setFailed(true),
    );
  }, [any]);

  if (!any) {
    return (
      <div className="card flex flex-col items-center gap-2 px-6 py-14 text-center">
        <Bead icon="bookmark" size={60} />
        <p className="mt-2 text-[17px] font-bold tracking-tight">No bookmarks yet</p>
        <p className="mb-3 max-w-[40ch] text-[15px] text-[var(--muted)]">Press the bookmark beside an ayah to keep it here. Bookmarks stay in this browser.</p>
        <Link href="/#surahs" className="chip">Choose a surah</Link>
      </div>
    );
  }
  if (failed) return <Problem icon="warn" text="The text could not be loaded. Check your connection, then reload the page." />;
  if (!texts) return <p className="flex justify-center py-16"><Spinner label="Loading bookmarks" /></p>;

  return (
    <div className="card reading">
      {keys.map((key) => {
        const [s, a] = key.split(":").map(Number);
        const of = (all: string[][]) => all[s - 1][a - 1];
        return (
          <div key={key}>
            <p className="pt-5 text-[14px] font-bold">{SURAHS[s - 1].name}</p>
            <AyahRow ayah={{ key, surah: s, number: a, arabic: of(texts.ar), en: of(texts.en), ml: of(texts.ml), page: texts.pages[key] }} />
          </div>
        );
      })}
    </div>
  );
}
