import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Sky from "@/components/glass/Sky";
import LessonView from "@/components/hifz/LessonView";
import { isLesson, lessonOf, nameOf } from "@/lib/path";
import { arabicOf, getWords } from "@/lib/quran";
import { bare } from "@/lib/questions";
import { SURAHS } from "@/lib/surahs";

type Props = { params: Promise<{ lesson: string }> };

// There are many: each is built when it is first asked for, and kept.
export const generateStaticParams = () => [];

/** "78-1-5" */
async function find(params: Props["params"]) {
  const { lesson } = await params;
  if (!/^\d{1,3}-\d{1,3}-\d{1,3}$/.test(lesson)) notFound();
  const found = lessonOf(lesson.replace("-", ":"));
  if (!isLesson(found)) notFound();
  return found;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Learn ${nameOf(await find(params))}`, robots: { index: false } };
}

const wordsOf = (surah: number, ayah: number) => arabicOf(surah, ayah).split(/\s+/).filter(Boolean);
const meantIn = (surah: number, ayah: number) => (getWords(surah, ayah) ?? []).flatMap((w) => (w.ml ? [{ arabic: w.arabic, meaning: w.ml }] : []));
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

export default async function LessonPage({ params }: Props) {
  const lesson = await find(params);
  const { surah, from, to } = lesson;
  // Wrong answers come from ayahs near it, so that they look as if they belonged.
  const near = [...range(Math.max(1, from - 12), from - 1), ...range(to + 1, Math.min(SURAHS[surah - 1].ayahs, to + 12))];
  return (
    <>
      <Sky aura="orchid" />
      <LessonView
        key={lesson.id}
        lesson={lesson}
        ayahs={range(from, to).map((number) => ({ number, words: wordsOf(surah, number) }))}
        near={[...new Set(near.flatMap((a) => wordsOf(surah, a)).map(bare))].slice(0, 90)}
        ml={{ meant: range(from, to).map((a) => meantIn(surah, a)), near: near.flatMap((a) => meantIn(surah, a)).slice(0, 60) }}
      />
    </>
  );
}
