import type { Metadata } from "next";
import Journey from "@/components/journey/Journey";
import { getAyahs, getWords } from "@/lib/quran";
import "./journey.css";

export const metadata: Metadata = {
  title: "The journey",
  description: "From the first word of the Quran, through its 604 pages, to a city with a tower for each of its 114 surahs.",
  alternates: { canonical: "/journey" },
};

export default async function JourneyPage() {
  const [[read], opening] = await Promise.all([getAyahs(96, 1, 1), getAyahs(1)]);
  return (
    <Journey
      word={getWords(96, 1)?.[0].arabic ?? read.arabic.split(" ")[0]}
      read={{ key: read.key, arabic: read.arabic, en: read.en, ml: read.ml }}
      opening={opening.map((a) => a.arabic)}
    />
  );
}
