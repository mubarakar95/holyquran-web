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
    <div className="wide pt-8 max-sm:pt-5" style={auraStyle("orchid")}>
      <Sky aura="orchid" />
      <Bookmarks />
    </div>
  );
}
