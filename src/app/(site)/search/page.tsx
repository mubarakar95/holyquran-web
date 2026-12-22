import { Suspense } from "react";
import type { Metadata } from "next";
import Sky from "@/components/glass/Sky";
import SearchResults from "@/components/site/SearchResults";

export const metadata: Metadata = {
  title: "Search",
  description: "Search the Quran in Arabic, English and Malayalam, or go straight to a surah, ayah, juz or page.",
  alternates: { canonical: "/search" },
};

export default function SearchPage() {
  return (
    <>
      <Sky aura="sky" />
      <Suspense>
        <SearchResults />
      </Suspense>
    </>
  );
}
