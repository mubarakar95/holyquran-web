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
    <div className="mx-auto max-w-[800px] px-3.5 pt-8" style={auraStyle("sky")}>
      <Sky aura="sky" />
      <h1 className="mb-4 text-center text-[clamp(26px,4.4vw,38px)] leading-tight font-bold tracking-[-0.03em]">Search the Quran</h1>
      <Suspense>
        <SearchResults />
      </Suspense>
    </div>
  );
}
