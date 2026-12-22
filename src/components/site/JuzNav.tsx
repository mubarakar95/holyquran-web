"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { JUZ_STARTS, SURAHS } from "@/lib/surahs";

/** Every juz, and under the one being read the surahs in it. */
export default function JuzNav({ current, parts }: { current: number; parts: { id: number; from: number }[] }) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const here = list.current?.querySelector<HTMLElement>("[aria-current]");
    if (list.current && here) list.current.scrollTop = here.offsetTop - list.current.clientHeight / 3;
  }, []);

  return (
    <nav aria-label="Juz" className="surah-nav card">
      <div ref={list} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-2.5">
        {JUZ_STARTS.map((_, i) => (
          <div key={i}>
            <Link href={`/juz/${i + 1}`} prefetch={false} aria-current={i + 1 === current ? "page" : undefined}>Juz {i + 1}</Link>
            {i + 1 === current &&
              parts.map(({ id, from }) => (
                <Link key={id} href={`#${id}:${from}`} className="!min-h-8 !pl-6 text-[13px] text-[var(--muted)]">{SURAHS[id - 1].name}</Link>
              ))}
          </div>
        ))}
      </div>
    </nav>
  );
}
