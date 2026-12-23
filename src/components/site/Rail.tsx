"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Segments } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import { moves } from "@/lib/light";
import { JUZ_PAGES } from "@/lib/pages";
import { useRecord } from "@/lib/record";
import { findSurahs, surahHref } from "@/lib/search";
import { JUZ_STARTS, spansOfJuz, SURAHS } from "@/lib/surahs";
import ScrollRuler from "./ScrollRuler";

export type By = "surah" | "juz" | "order";
export interface Open {
  by: "surah" | "juz";
  id: number;
  /** The juz it is open at, where there is one. */
  juz?: number;
}

const MADINAN = "#1fa07d";
const MAKKAN = "#f0713c";
const length = (ayahs: number) => 0.12 + 0.88 * Math.sqrt(ayahs / 286);

/** The whole Quran down the left of the site. What is open in it is lit, and that light fills the stage. */
export default function Rail({ open, mushaf, onPick }: { open: Open | null; mushaf: boolean; onPick: (o: Open, e: MouseEvent) => void }) {
  const list = useRef<HTMLDivElement>(null);
  const { inSurah } = useRecord();
  const [query, setQuery] = useState("");
  // Until another is chosen, the list is of whatever is open.
  const [chosen, setChosen] = useState<{ by: By; over?: string } | null>(null);
  const by = chosen && chosen.over === open?.by ? chosen.by : (open?.by ?? "surah");

  const rows = useMemo(() => {
    if (by === "juz") {
      return JUZ_STARTS.map((_, i) => {
        const spans = spansOfJuz(i + 1);
        const { surah, from } = spans[0];
        const ayahs = spans.reduce((n, s) => n + s.to - s.from + 1, 0);
        const read = spans.reduce((n, s) => n + (inSurah[s.surah.id - 1] / s.surah.ayahs) * (s.to - s.from + 1), 0);
        return { id: i + 1, n: i + 1, name: `Juz ${i + 1}`, note: mushaf ? `page ${JUZ_PAGES[i]}` : `from ${surah.name} ${surah.id}:${from}`, arabic: "", href: mushaf ? `/page/${JUZ_PAGES[i]}` : `/juz/${i + 1}`, colour: "var(--mid)", length: 0.2 + 0.8 * Math.sqrt(ayahs / 564), fill: read / ayahs };
      });
    }
    const found = query.trim() ? findSurahs(query) : SURAHS;
    const sorted = by === "order" ? [...found].sort((a, b) => a.order - b.order) : found;
    return sorted.map((s) => ({
      id: s.id,
      n: by === "order" ? s.order : s.id,
      name: s.name,
      note: mushaf ? `page ${s.page}` : `${s.meaning}, ${s.ayahs}`,
      arabic: s.arabic,
      href: mushaf ? `/page/${s.page}` : surahHref(s.id),
      colour: s.madinan ? MADINAN : MAKKAN,
      length: length(s.ayahs),
      fill: inSurah[s.id - 1] / s.ayahs,
    }));
  }, [by, query, inSurah, mushaf]);

  const current = !open ? null : (open.by === "juz") === (by === "juz") ? open.id : by === "juz" ? (open.juz ?? null) : null;

  // Brings what is open into view.
  const born = useRef(0);
  useEffect(() => {
    const box = list.current;
    const row = box?.querySelector<HTMLElement>("[aria-current]");
    born.current ||= performance.now();
    if (!box || !row) return;
    // The place a reader left is known only once the page has opened.
    const opening = performance.now() - born.current < 900;
    const above = row.offsetTop - box.scrollTop;
    if (opening || above < 0 || above > box.clientHeight - row.offsetHeight) {
      box.scrollTo({ top: row.offsetTop - box.clientHeight * 0.38, behavior: !opening && moves() ? "smooth" : "auto" });
    }
  }, [current, by]);

  return (
    <nav id="surahs" aria-label="Surahs and juz" className="rail">
      <div className="rail-head">
        <Segments
          label="List by"
          options={[{ value: "surah", label: "Surah" }, { value: "juz", label: "Juz" }, { value: "order", label: "Revealed" }]}
          value={by}
          onChange={(to) => setChosen({ by: to, over: open?.by })}
        />
        {by !== "juz" && (
          <label className="field">
            <Qalam name="search" size={18} />
            <input type="search" aria-label="Find a surah" placeholder="Find a surah" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        )}
      </div>
      <div className="rail-body">
        {rows.length > 0 && (
          <ScrollRuler
            scroller="rail-list"
            items=".rail-row"
            label={by === "juz" ? "Juz of the Quran" : "Surahs of the Quran"}
            lengths={rows.map((r) => r.length)}
            names={rows.map((r) => r.name)}
            fill={rows.map((r) => r.fill)}
            colours={rows.map((r) => r.colour)}
          />
        )}
        <div id="rail-list" ref={list} className="rail-list">
          {rows.map((r) => (
            <Link
              key={r.id}
              href={r.href}
              prefetch={false}
              className="rail-row"
              aria-current={r.id === current ? "page" : undefined}
              onClick={(e) => {
                // One opened in another tab changes nothing here.
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey) onPick({ by: by === "juz" ? "juz" : "surah", id: r.id }, e);
              }}
            >
              <span className="rail-number">{r.n}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] leading-tight font-semibold tracking-tight">{r.name}</span>
                <span className="rail-note">{r.note}</span>
              </span>
              {r.arabic && <span lang="ar" className="arabic">{r.arabic}</span>}
            </Link>
          ))}
          {rows.length === 0 && <p className="px-3 py-8 text-[14px] text-[var(--muted)]">No surah is called “{query.trim()}”.</p>}
        </div>
      </div>
      <p className="rail-foot">
        <span><i className="nuqta" style={{ background: MAKKAN }} /> Makkan</span>
        <span><i className="nuqta" style={{ background: MADINAN }} /> Madinan</span>
        <Link href="/about" className="ml-auto">About</Link>
      </p>
    </nav>
  );
}
