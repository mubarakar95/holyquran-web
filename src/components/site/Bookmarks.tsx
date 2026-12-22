"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Problem from "@/components/glass/Problem";
import AuraCard from "@/components/glass/AuraCard";
import DotNumber from "@/components/glass/DotNumber";
import Qalam from "@/components/glass/Qalam";
import { Spinner } from "@/components/glass/kit";
import { useBookmarks } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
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

  const head = (
    <header className="stage-head">
      {any && <DotNumber text={`${keys.length}`} height={44} />}
      <div>
        <h1 className="stage-title">Bookmarks</h1>
        <p className="mt-1.5 text-[15px]">Kept in this browser</p>
      </div>
    </header>
  );

  if (!any) {
    return (
      <>
        {head}
        <div className="main-scroll fills grid gap-2.5 lg:grid-cols-[1.4fr_1fr_1fr]">
          <AuraCard aura="orchid" core={{ at: [0.5, 0.36], share: [0.3, 0.26] }} className="min-h-80 p-6">
            <span className="absolute top-[36%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-white"><Qalam name="bookmark" size={54} nuqta="var(--glow)" /></span>
            <span className="absolute inset-x-6 bottom-6">
              <span className="section-title block">Nothing kept yet</span>
              <span className="mt-1 block max-w-[46ch] text-[15px] leading-snug">Press the bookmark beside any ayah and it will wait for you here.</span>
            </span>
          </AuraCard>
          {["2:255", "59:22"].map((key) => {
            const [s, a] = key.split(":").map(Number);
            return (
              <Link key={key} href={surahHref(s, a)} className="card springy flex flex-col justify-between p-6">
                <span lang="ar" className="arabic text-right text-[44px]">{SURAHS[s - 1].arabic}</span>
                <span>
                  <span className="section-title block">{SURAHS[s - 1].name} {key}</span>
                  <span className="mt-1 block text-[15px] text-[var(--muted)]">Open this ayah</span>
                </span>
              </Link>
            );
          })}
        </div>
      </>
    );
  }
  if (failed) return <>{head}<Problem icon="warn" text="The text could not be loaded. Check your connection, then reload the page." /></>;
  if (!texts) return <>{head}<p className="flex justify-center py-16"><Spinner label="Loading bookmarks" /></p></>;

  return (
    <>
      {head}
      <div className="main-scroll grid content-start gap-2.5 min-[1500px]:grid-cols-2">
        {keys.map((key) => {
          const [s, a] = key.split(":").map(Number);
          const of = (all: string[][]) => all[s - 1][a - 1];
          return (
            <div key={key} className="card reading min-w-0">
              <Link href={inSurahHref(key)} prefetch={false} className="section-title block pt-5">{SURAHS[s - 1].name}</Link>
              <AyahRow ayah={{ key, surah: s, number: a, arabic: of(texts.ar), en: of(texts.en), ml: of(texts.ml), page: texts.pages[key] }} />
            </div>
          );
        })}
      </div>
    </>
  );
}
