import { JUZ_STARTS, juzOf, SURAHS } from "./surahs";
import { wordsBetween } from "./word-counts";

/* The path that a plan of hifz lays out, lesson by lesson. Nothing here needs a browser. */

/** A few ayahs that follow one another in a surah. */
export interface Lesson {
  /** "78:1-5". Progress is kept under it, so how ayahs are grouped must not change. */
  id: string;
  surah: number;
  from: number;
  to: number;
}
export const lessonOf = (id: string): Lesson => {
  const [surah, from, to] = id.split(/[:-]/).map(Number);
  return { id, surah, from, to };
};
const lesson = (surah: number, from: number, to: number): Lesson => ({ id: `${surah}:${from}-${to}`, surah, from, to });
/** Where it is taken. */
export const lessonHref = ({ id }: Lesson) => `/hifz/${id.replace(":", "-")}`;
export const ayahsOf = (l: Lesson) => l.to - l.from + 1;
export const isWhole = (l: Lesson) => l.from === 1 && l.to === SURAHS[l.surah - 1].ayahs;
export const rangeOf = (l: Lesson) => (l.from === l.to ? `${l.from}` : `${l.from} to ${l.to}`);
export const nameOf = (l: Lesson) => (isWhole(l) ? SURAHS[l.surah - 1].name : `${SURAHS[l.surah - 1].name} ${rangeOf(l)}`);

/** Short surahs are learned whole, and the others of the last juz by five ayahs or so. */
function short(surah: number): Lesson[] {
  const all = SURAHS[surah - 1].ayahs;
  if (all <= 7) return [lesson(surah, 1, all)];
  // Parted evenly, so that none is left with a single ayah.
  const parts = Math.ceil(all / 5);
  const longer = all % parts;
  let from = 1;
  return Array.from({ length: parts }, (_, i) => {
    const size = Math.floor(all / parts) + (i < longer ? 1 : 0);
    from += size;
    return lesson(surah, from - size, from - 1);
  });
}
/** Ayahs are longer before that, so a lesson is at most seven, or sixty words: about half a page. None runs over the start of a juz. */
function long(surah: number): Lesson[] {
  const found: Lesson[] = [];
  const all = SURAHS[surah - 1].ayahs;
  let [from, words] = [1, 0];
  for (let a = 1; a <= all; a++) {
    const next = wordsBetween(surah, a, a);
    if (a > from && (words + next > 60 || a - from >= 7 || juzOf(surah, a) !== juzOf(surah, from))) {
      found.push(lesson(surah, from, a - 1));
      [from, words] = [a, 0];
    }
    words += next;
  }
  return [...found, lesson(surah, from, all)];
}
const bySurah: Lesson[][] = [];
export const lessonsOf = (surah: number) => (bySurah[surah] ??= surah >= 78 ? short(surah) : long(surah));
export const isLesson = (l: Lesson) => l.surah >= 1 && l.surah <= 114 && lessonsOf(l.surah).some((m) => m.id === l.id);

export type Goal = "amma" | "juz" | "surah" | "end" | "start";
export interface Plan {
  goal: Goal;
  /** The juz or the surah, where it is one. */
  number: number;
  /** New lessons on each day of learning. */
  perDay: number;
  /** The days of learning, 0 for Sunday. What is held is gone over on every day. */
  days: number[];
}
export const FIRST_PLAN: Plan = { goal: "amma", number: 30, perDay: 1, days: [0, 1, 2, 3, 4, 5, 6] };

export interface Stage {
  title: string;
  note: string;
  lessons: Lesson[];
}
const span = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, i) => from - i).flatMap(lessonsOf);
/** The last juz as it is mostly learned: from its end, the shortest first. */
const amma = (): Stage[] => [
  { title: "The last four", note: "Where most people begin", lessons: span(114, 111) },
  { title: "Short surahs", note: "An-Nasr to Al-Fil", lessons: span(110, 105) },
  { title: "Al-Humazah to Al-Qadr", note: "A little longer each time", lessons: span(104, 97) },
  { title: "Al-'Alaq to Ad-Duhaa", note: "The first revelation is among them", lessons: span(96, 93) },
  { title: "Al-Layl to Al-Fajr", note: "Four surahs, learned in parts", lessons: span(92, 89) },
  { title: "Al-Ghashiyah to An-Naba", note: "Back to where the juz begins", lessons: span(88, 78) },
];
function ofJuz(juz: number): Stage[] {
  if (juz === 30) return amma();
  const until = JUZ_STARTS[juz][0];
  const found: Stage[] = [];
  for (let s = JUZ_STARTS[juz - 1][0]; s <= until; s++) {
    const lessons = lessonsOf(s).filter((l) => juzOf(s, l.from) === juz);
    if (lessons.length) found.push({ title: SURAHS[s - 1].name, note: `Juz ${juz}, ayahs ${lessons[0].from} to ${lessons.at(-1)!.to}`, lessons });
  }
  return found;
}
function ofSurah(surah: number): Stage[] {
  const all = lessonsOf(surah);
  return Array.from({ length: Math.ceil(all.length / 10) }, (_, i) => {
    const lessons = all.slice(i * 10, i * 10 + 10);
    return { title: all.length > 10 ? `Part ${i + 1}` : SURAHS[surah - 1].name, note: `Ayahs ${lessons[0].from} to ${lessons.at(-1)!.to}`, lessons };
  });
}
export function stagesOf({ goal, number }: Plan): Stage[] {
  if (goal === "amma") return amma();
  if (goal === "juz") return ofJuz(number);
  if (goal === "surah") return ofSurah(number);
  const all = Array.from({ length: 30 }, (_, i) => i + 1);
  return (goal === "end" ? all.reverse() : all).flatMap(ofJuz);
}
export const planName = ({ goal, number }: Plan) => (goal === "amma" ? "Juz Amma" : goal === "juz" ? `Juz ${number}` : goal === "surah" ? SURAHS[number - 1].name : "The whole Quran");

/** The day on which the last of some new lessons is learned, or null where that never is. */
export function finishOf({ perDay, days }: Plan, lessons: number, from: Date): Date | null {
  if (lessons <= 0 || !days.length) return null;
  const sessions = Math.ceil(lessons / perDay);
  const weeks = Math.floor((sessions - 1) / days.length);
  let left = sessions - weeks * days.length;
  const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + weeks * 7, 12);
  for (;;) {
    if (days.includes(day.getDay()) && --left === 0) return day;
    day.setDate(day.getDate() + 1);
  }
}
