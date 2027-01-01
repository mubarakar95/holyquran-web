import type { Metadata } from "next";
import Sky from "@/components/glass/Sky";
import Hifz from "@/components/hifz/Hifz";

export const metadata: Metadata = {
  title: "Learn the Quran by heart",
  description: "A plan for your hifz: a new lesson each day, what you hold brought back before it fades, and a check of every word that you recite from memory.",
  alternates: { canonical: "/hifz" },
};

export default function HifzPage() {
  return (
    <>
      <Sky aura="orchid" />
      <Hifz />
    </>
  );
}
