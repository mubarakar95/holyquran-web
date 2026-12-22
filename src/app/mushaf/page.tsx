import type { Metadata } from "next";
import Reader from "@/components/Reader";

export const metadata: Metadata = {
  title: "Mushaf",
  description: "The 15-line Madani mushaf, page by page, with recitation, translation and word-by-word meanings.",
  alternates: { canonical: "/mushaf" },
};

/** The mushaf where the reader left it. */
export default function MushafPage() {
  return <Reader />;
}
