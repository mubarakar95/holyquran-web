"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import Book from "@/components/mushaf/Book";

const MushafPage = dynamic(() => import("@/components/MushafPage"), { ssr: false });
/** Al-Ikhlas, Al-Falaq and An-Nas, which many know by heart. */
const FIRST = 604;

/** A page of the mushaf itself, between its edges. */
export default function LivePage() {
  const place = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [page, setPage] = useState(FIRST);
  const [lit, setLit] = useState<string | null>(null);

  // It brings its own lettering, which can wait until the page is about to be seen.
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "60%" });
    seen.observe(place.current!);
    return () => seen.disconnect();
  }, []);

  return (
    <div ref={place} data-view="one" className="live-page">
      <Book page={page} last={page} onTurn={setPage}>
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
