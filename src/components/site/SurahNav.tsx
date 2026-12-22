"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Qalam from "@/components/glass/Qalam";
import { findSurahs, surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";

/** The surahs beside the one being read, on screens with room for both. */
export default function SurahNav({ current }: { current: number }) {
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const found = query.trim() ? findSurahs(query) : SURAHS;

  useEffect(() => {
    const here = list.current?.querySelector<HTMLElement>("[aria-current]");
    if (list.current && here) list.current.scrollTop = here.offsetTop - list.current.clientHeight / 2;
  }, []);

  return (
    <nav aria-label="Surahs" className="surah-nav card">
      <label className="field m-2.5">
        <Qalam name="search" size={18} />
        <input type="search" aria-label="Find a surah" placeholder="Find a surah" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div ref={list} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pb-2.5">
        {found.map((s) => (
          <Link key={s.id} href={surahHref(s.id)} prefetch={false} aria-current={s.id === current ? "page" : undefined}>
            <span className="w-7 text-[12px] text-[var(--muted)] tabular-nums">{s.id}</span>
            <span className="truncate">{s.name}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
