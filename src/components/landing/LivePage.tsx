"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import Book from "@/components/mushaf/Book";
import type { HighlightWord } from "@/lib/types";

const MushafPage = dynamic(() => import("@/components/MushafPage"), { ssr: false });

interface Props {
  /** The page on the right. The one on the left comes after it. */
  first: number;
  /** Whether their lettering has come. */
  ready: boolean;
  /** The ayah and the word that are marked, and whether they are on the left page. */
  left?: boolean;
  ayah?: string | null;
  word?: HighlightWord | null;
}

const still = () => {};

/** The mushaf itself, open at two pages between its edges, to be looked at. */
export default function LivePages({ first, ready, left = false, ayah = null, word = null }: Props) {
  // One page is laid out after the other, for both at once would hold up what moves.
  const [second, setSecond] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const wait = setTimeout(() => setSecond(first + 1), 280);
    return () => clearTimeout(wait);
  }, [first, ready]);
  const leaf = (page: number, comes: boolean, marked: boolean) => (
    <div className="quran-single-page-wrapper">
      <div className="quran-single-page-container">
        {comes && <MushafPage key={page} currentPage={page} isSinglePage highlightVerseKey={marked ? ayah : null} highlightWord={marked ? word : null} onVerseClick={still} />}
      </div>
    </div>
  );
  return (
    <div data-view="two" className="live-page">
      <Book page={first} last={first + 1} onTurn={still}>
        <div className="spread">
          <div className="leaf-left"><div>{leaf(first + 1, second === first + 1, left)}</div><i /></div>
          <div className="leaf-right">{leaf(first, ready, !left)}</div>
        </div>
      </Book>
    </div>
  );
}
