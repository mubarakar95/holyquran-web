import type { Metadata } from "next";
import Journey from "@/components/journey/Journey";
import { arabicOf, getAyahs, PAIRS } from "@/lib/quran";
import { SURAHS } from "@/lib/surahs";
import "../bar.css";
import "./journey.css";

export const metadata: Metadata = {
  title: "Why we made this",
  description: "You meant to finish the Quran. The days fill up, and what you learned slips away. A film that goes on as you scroll, to a city where every building is a way in.",
  alternates: { canonical: "/journey" },
};

export default async function JourneyPage() {
  const [[easy], first, second] = await Promise.all([getAyahs(54, 17, 17), getAyahs(1), getAyahs(2, 1, 5)]);
  return (
    <Journey
      pairs={PAIRS}
      cover={arabicOf(56, 77)}
      easy={{ key: easy.key, arabic: easy.arabic, en: easy.en, ml: easy.ml }}
      opening={[first, second].map((ayahs, i) => ({ name: SURAHS[i].arabic, ayahs: ayahs.map((a) => a.arabic) }))}
    />
  );
}
