"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import Book from "@/components/mushaf/Book";

const MushafPage = dynamic(() => import("@/components/MushafPage"), { ssr: false });

interface Props {
  page: number;
  /** Whether its lettering has come. */
  ready: boolean;
  onPage: (page: number) => void;
}

/** A page of the mushaf itself, between its edges. */
export default function LivePage({ page, ready, onPage }: Props) {
  const [lit, setLit] = useState<string | null>(null);
  return (
    <div data-view="one" className="live-page">
      <Book page={page} last={page} onTurn={onPage}>
        <div className="quran-single-page-wrapper">
          <div className="quran-single-page-container">
            {ready && (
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
