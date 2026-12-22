"use client";

import Link from "next/link";
import { useState } from "react";
import { Segments } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import { findSurahs, surahHref } from "@/lib/search";
import { JUZ_STARTS, spansOfJuz, SURAHS, type Surah } from "@/lib/surahs";

type By = "surah" | "juz" | "order";

export function SurahLink({ surah, number = surah.id }: { surah: Surah; number?: number }) {
  return (
    <Link href={surahHref(surah.id)} prefetch={false} className="card surah-link springy">
      <span className="surah-number" style={{ "--tint": surah.madinan ? "#189a78" : "#f0541c" } as React.CSSProperties}>{number}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold tracking-tight">{surah.name}</span>
        <span className="block truncate text-[13px] text-[var(--muted)]">{surah.meaning}</span>
      </span>
      <span className="text-right">
        <span lang="ar" className="arabic block text-[21px] leading-[1.5]">{surah.arabic}</span>
        <span className="block text-[12px] text-[var(--muted)] tabular-nums">{surah.ayahs} ayahs</span>
      </span>
    </Link>
  );
}

/** Every surah and juz, to open one. */
export default function SurahBrowser() {
  const [by, setBy] = useState<By>("surah");
  const [query, setQuery] = useState("");
  const found = query.trim() ? findSurahs(query) : SURAHS;
  const listed = by === "order" ? [...found].sort((a, b) => a.order - b.order) : found;

  return (
    <section id="surahs" aria-label="Surahs" className="dark band">
      <div className="wide">
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <h2 className="page-title mr-auto">{by === "juz" ? "30 juz" : "114 surahs"}</h2>
        {by !== "juz" && (
          <label className="field w-[240px] max-sm:order-last max-sm:w-full">
            <Qalam name="search" size={18} />
            <input type="search" aria-label="Filter surahs" placeholder="Filter surahs" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        )}
        <div className="w-[340px] max-sm:w-full">
          <Segments
            label="Browse by"
            options={[{ value: "surah", label: "Surah" }, { value: "juz", label: "Juz" }, { value: "order", label: "Revelation" }]}
            value={by}
            onChange={setBy}
          />
        </div>
      </div>

      {by === "juz" ? (
        <div className="index-grid">
          {JUZ_STARTS.map((_, i) => (
            <div key={i} className="card p-4">
              <Link href={`/juz/${i + 1}`} prefetch={false} className="mb-1.5 flex items-center justify-between text-[15px] font-bold">
                Juz {i + 1} <Qalam name="chevronRight" size={18} />
              </Link>
              <ul className="text-[14px]">
                {spansOfJuz(i + 1).map(({ surah, from, to }) => (
                  <li key={surah.id}>
                    <Link href={`${surahHref(surah.id)}${from > 1 ? `#${surah.id}:${from}` : ""}`} prefetch={false} className="flex justify-between gap-3 py-1 text-[var(--muted)] hover:text-[var(--foreground)]">
                      <span className="truncate">{surah.name}</span>
                      <span className="shrink-0 tabular-nums">{from}–{to}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : listed.length ? (
        <div className="index-grid">
          {listed.map((s) => <SurahLink key={s.id} surah={s} number={by === "order" ? s.order : s.id} />)}
        </div>
      ) : (
        <p className="py-14 text-center text-[15px] text-[var(--muted)]">No surah is called “{query.trim()}”.</p>
      )}
      </div>
    </section>
  );
}
