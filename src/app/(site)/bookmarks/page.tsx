import type { Metadata } from "next";
import Sky from "@/components/glass/Sky";
import Bookmarks from "@/components/site/Bookmarks";

export const metadata: Metadata = {
  title: "Bookmarks",
  description: "The ayahs you have bookmarked, kept in this browser.",
  robots: { index: false },
};

export default function BookmarksPage() {
  return (
    <>
      <Sky aura="orchid" />
      <Bookmarks />
    </>
  );
}
