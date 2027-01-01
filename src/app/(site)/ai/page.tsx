import type { Metadata } from "next";
import Sky from "@/components/glass/Sky";
import Superintelligence from "@/components/site/Superintelligence";

export const metadata: Metadata = {
  title: "Superintelligence for your hifz",
  description: "An AI that finds any ayah you recite, checks your words, letters and tajweed, and tells you what to recite again today. It runs on your own device.",
  alternates: { canonical: "/ai" },
};

export default function AiPage() {
  return (
    <>
      <Sky aura="clay" />
      <Superintelligence />
    </>
  );
}
