import { Suspense } from "react";
import type { Metadata } from "next";
import Sky from "@/components/glass/Sky";
import SearchResults from "@/components/site/SearchResults";
import { auraStyle } from "@/lib/aura";

export const metadata: Metadata = {
  title: "Search",
  description: "Search the Quran in Arabic, English and Malayalam, or go straight to a surah, ayah, juz or page.",
  alternates: { canonical: "/search" },
};

export default function SearchPage() {
  return (
    <div className="wide pt-8 max-sm:pt-5" style={auraStyle("sky")}>
      <Sky aura="sky" />
      <h1 className="page-title mb-6 px-1">Search the Quran</h1>
      <Suspense>
        <SearchResults />
      </Suspense>
    </div>
  );
}
