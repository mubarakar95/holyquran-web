import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Similar verses",
  description: "Verses of the Quran that are easily mixed up when reciting from memory, side by side, with a quiz to tell them apart.",
  alternates: { canonical: "/mushtabihat" },
};

export default function MushtabihatLayout({ children }: { children: React.ReactNode }) {
  return children;
}
