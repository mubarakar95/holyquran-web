import { useMemo } from "react";
import { kept } from "./reading";
import { dayName } from "./record";
import { ayahsOf, finishOf, FIRST_PLAN, lessonOf, lessonsOf, stagesOf, type Lesson, type Plan } from "./path";
import { juzOf, SURAHS } from "./surahs";
import { wordsBetween } from "./word-counts";

/*
 * Learning the Quran by heart, lesson by lesson: the plan, the path that it
 * lays out, and when what was learned comes back. The same as in the phone app
 * (its lib/core/journey), so that a lesson there is the same lesson here. It is
 * all kept in the reader's own browser.
 */

/* ---------------------------------------------------------- what is held */

export interface Held {
  /** 0 to 5. At 0 it was seen, and is not held yet. */
  level: number;
  /** How much the wait grows each time. */
  ease: number;
  /** When it is to be gone over again, in milliseconds. 0 is at once. */
  due: number;
  times: number;
  /** It was marked as learned before, and has not been gone over here. */
  known?: true;
}
const TOP = 5;
/** The days that each level waits. */
const WAITS = [0, 1, 3, 7, 16, 35];
const DAY = 864e5;
const within = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** From this share of it right, a lesson is held better than before. */
export const PASS = 0.8;
export function after(held: Held | undefined, score: number, now: number): Held {
  const { level, ease, times } = held ?? { level: 0, ease: 2, times: 0 };
  const [l, e] = score >= PASS ? [Math.min(level + 1, TOP), ease + 0.05] : score >= 0.5 ? [level, ease - 0.05] : [Math.max(level - 1, 0), ease - 0.15];
  const next = within(e, 1.3, 2.8);
  return { level: l, ease: next, due: l ? now + WAITS[l] * (next / 2) * DAY : 0, times: times + 1 };
}
const isWeak = (h: Held) => h.level === 0 || h.ease < 1.9;

/** The three strands of a day, as hifz has long been taught: sabaq, sabqi and manzil. */
export type Track = "fresh" | "recent" | "older";
export const TRACKS: Track[] = ["fresh", "recent", "older"];
export const trackOf = (held: Held | undefined): Track => (!held ? "fresh" : held.level <= 2 ? "recent" : "older");

type Holding = Record<string, Held>;
type Log = Record<string, Record<string, Track>>;
const plans = kept<Plan | null>("quran-hifz-plan", null);
const holding = kept<Holding>("quran-hifz-held", {});
/** By day, which lessons were taken, and as what. */
const logs = kept<Log>("quran-hifz-log", {});
const goals = kept("quran-page-goal", 2);

export const setPlan = plans.write;
/** How many pages are to be read in a day. */
export const usePageGoal = goals.use;
export const setPageGoal = goals.write;
export const heldNow = (id: string): Held | undefined => holding.read()[id];

/** Notes a lesson that was taken, by the share of it that was right, and gives how it is held now. */
export function record(id: string, score: number): Held {
  const all = holding.read();
  const now = after(all[id], score, Date.now());
  const day = dayName();
  const log = logs.read();
  // Taken twice in a day, it counts once.
  logs.write({ ...log, [day]: { [id]: trackOf(all[id]), ...log[day] } });
  holding.write({ ...all, [id]: now });
  return now;
}
/** Counts a surah as learned before. It comes back over the next two weeks, a little each day. */
export function know(surah: number) {
  const all = holding.read();
  const found = lessonsOf(surah).filter((l) => !all[l.id]?.level);
  const now = Date.now();
  holding.write({ ...all, ...Object.fromEntries(found.map((l, i) => [l.id, { level: 3, ease: 2, due: now + (1 + ((surah + i) % 14)) * DAY, times: 1, known: true } satisfies Held])) });
}
/** Takes that back, but for what has been gone over since. */
export function unknow(surah: number) {
  const own = new Set(lessonsOf(surah).map((l) => l.id));
  holding.write(Object.fromEntries(Object.entries(holding.read()).filter(([id, h]) => !(own.has(id) && h.known))));
}

/* ------------------------------------------------------------------- today */

/** No more than this many of a kind come back in a day, so that a week away is not a wall. */
const MOST = 5;
export interface Session {
  todo: { lesson: Lesson; track: Track }[];
  done: { lesson: Lesson; track: Track }[];
}
function sessionOf(plan: Plan, path: Lesson[], all: Holding, log: Log, now: Date): Session {
  const done = Object.entries(log[dayName(now)] ?? {}).map(([id, track]) => ({ lesson: lessonOf(id), track }));
  const count = (t: Track) => done.filter((d) => d.track === t).length;
  const back: Record<Track, Lesson[]> = { fresh: [], recent: [], older: [] };
  const due = Object.entries(all).filter(([, h]) => h.due <= now.getTime()).sort(([, a], [, b]) => a.due - b.due);
  for (const [id, h] of due) {
    const t = trackOf(h);
    if (back[t].length + count(t) < MOST) back[t].push(lessonOf(id));
  }
  const wanted = plan.days.includes(now.getDay()) ? plan.perDay - count("fresh") : 0;
  for (const l of path) {
    if (back.fresh.length >= wanted) break;
    if (!all[l.id]) back.fresh.push(l);
    // Not passed yet, it is gone over before there is anything new.
    else if (!all[l.id].level) break;
  }
  return { todo: TRACKS.flatMap((track) => back[track].map((lesson) => ({ lesson, track }))), done };
}

export type State = "locked" | "open" | "due" | "held" | "firm";
/** How each lesson of a path stands. One opens when the one before it was passed. */
function statesOf(path: Lesson[], all: Holding, now: number): Map<string, State> {
  const found = new Map<string, State>();
  let open = true;
  for (const { id } of path) {
    const h = all[id];
    found.set(id, !h ? (open ? "open" : "locked") : h.due <= now ? "due" : h.level >= TOP ? "firm" : "held");
    open &&= !!h?.level;
  }
  return found;
}

let perJuz: number[] | null = null;
/** How much of each juz is held, 0 to 1, by its words. */
function sharesOf(all: Holding): number[] {
  const words = (l: Lesson) => wordsBetween(l.surah, l.from, l.to);
  if (!perJuz) {
    perJuz = Array(30).fill(0);
    for (const { id } of SURAHS) for (const l of lessonsOf(id)) perJuz[juzOf(id, l.from) - 1] += words(l);
  }
  const held: number[] = Array(30).fill(0);
  for (const [id, h] of Object.entries(all)) {
    const l = lessonOf(id);
    if (h.level) held[juzOf(l.surah, l.from) - 1] += words(l);
  }
  return held.map((n, i) => Math.min(1, n / perJuz![i]));
}

function overview(chosen: Plan | null, all: Holding, log: Log) {
  const now = new Date();
  const plan = chosen ?? FIRST_PLAN;
  const stages = stagesOf(plan);
  const path = stages.flatMap((s) => s.lessons);
  const session = sessionOf(plan, path, all, log, now);
  const tookOn = (ago: number) => !!log[dayName(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, 12))];
  // Today is not over, and breaks nothing yet.
  let streak = tookOn(0) ? 1 : 0;
  for (let ago = 1; tookOn(ago); ago++) streak++;
  const learned = path.filter((l) => all[l.id]).length;
  const begun = session.done.filter((d) => d.track === "fresh").length >= plan.perDay;
  return {
    chosen,
    plan,
    stages,
    path,
    session,
    streak,
    /** The last seven days, today at the end: what day it is, and whether a lesson was taken. */
    week: Array.from({ length: 7 }, (_, i) => ({ day: (now.getDay() + 1 + i) % 7, took: tookOn(6 - i) })),
    states: statesOf(path, all, now.getTime()),
    learned,
    finish: finishOf(plan, path.length - learned, begun ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) : now),
    ayahs: Object.entries(all).reduce((n, [id, h]) => n + (h.level ? ayahsOf(lessonOf(id)) : 0), 0),
    weak: Object.entries(all).filter(([, h]) => isWeak(h)).sort(([, a], [, b]) => a.ease - b.ease).map(([id]) => lessonOf(id)),
    juz: sharesOf(all),
    held: all,
    /** Whether all of a surah is held, and whether that was learned here. */
    knows: (surah: number) => lessonsOf(surah).every((l) => all[l.id]?.level),
    earned: (surah: number) => lessonsOf(surah).every((l) => all[l.id]?.level && !all[l.id].known),
  };
}
export type Overview = ReturnType<typeof overview>;
export function useLessons(): Overview {
  const [chosen, all, log] = [plans.use(), holding.use(), logs.use()];
  return useMemo(() => overview(chosen, all, log), [chosen, all, log]);
}
