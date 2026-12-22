import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Learn Quranic vocabulary",
  description: "Learn the words of the Quran by surah, juz or page, with flash cards and quizzes.",
  alternates: { canonical: "/learn" },
};

export default function LearnLayout({ children }: { children: React.ReactNode }) {
  return children;
}
