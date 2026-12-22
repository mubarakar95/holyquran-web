import type { Metadata } from "next";
import Sky from "@/components/glass/Sky";
import Bookmarks from "@/components/site/Bookmarks";
import { auraStyle } from "@/lib/aura";

export const metadata: Metadata = {
  title: "Bookmarks",
  description: "The ayahs you have bookmarked, kept in this browser.",
  robots: { index: false },
};

export default function BookmarksPage() {
  return (
    <div className="mx-auto max-w-[800px] px-3.5 pt-8" style={auraStyle("orchid")}>
      <Sky aura="orchid" />
      <h1 className="mb-4 px-1 text-[clamp(26px,4.4vw,38px)] leading-tight font-bold tracking-[-0.03em]">Bookmarks</h1>
      <Bookmarks />
    </div>
  );
}
