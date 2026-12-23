"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import Book from "@/components/mushaf/Book";
import { prefetchPage } from "@/lib/qcf4";

const MushafPage = dynamic(() => import("@/components/MushafPage"), { ssr: false });
/** Al-Ikhlas, Al-Falaq and An-Nas, which many know by heart. */
const FIRST = 604;

/** A page of the mushaf itself, between its edges. */
export default function LivePage({ onPage }: { onPage?: (page: number) => void }) {
  const place = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [page, setPage] = useState(FIRST);
  const [lit, setLit] = useState<string | null>(null);

  // It brings its own lettering, which is fetched on the way here. The page is
  // laid out once that has come, or it would show empty boxes at first.
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      prefetchPage(FIRST).then(() => setNear(true));
    }, { rootMargin: "200%" });
    seen.observe(place.current!);
    return () => seen.disconnect();
  }, []);

  return (
    <div ref={place} data-view="one" className="live-page">
      <Book page={page} last={page} onTurn={(n) => {
        setPage(n);
        onPage?.(n);
      }}>
        <div className="quran-single-page-wrapper">
          <div className="quran-single-page-container">
            {near && (
              <MushafPage
                key={page}
                currentPage={page}
                isSinglePage
                highlightVerseKey={lit}
                highlightWord={null}
                onVerseClick={(key: string) => setLit(key === lit ? null : key)}
              />
            )}
          </div>
        </div>
      </Book>
    </div>
  );
}
