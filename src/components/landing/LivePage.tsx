"use client";

import dynamic from "next/dynamic";
import Book from "@/components/mushaf/Book";

const MushafPage = dynamic(() => import("@/components/MushafPage"), { ssr: false });

interface Props {
  page: number;
  /** Whether its lettering has come. */
  ready: boolean;
}

const still = () => {};

/** A page of the mushaf itself, between its edges, to be looked at. */
export default function LivePage({ page, ready }: Props) {
  return (
    <div data-view="one" className="live-page">
      <Book page={page} last={page} onTurn={still}>
        <div className="quran-single-page-wrapper">
          <div className="quran-single-page-container">
            {ready && (
              <MushafPage
                key={page}
                currentPage={page}
                isSinglePage
                highlightVerseKey={null}
                highlightWord={null}
                onVerseClick={still}
              />
            )}
          </div>
        </div>
      </Book>
    </div>
  );
}
