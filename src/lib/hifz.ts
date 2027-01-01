import { kept } from "./reading";
import { dayName } from "./record";
import type { Looked, Mistake, Passage } from "./recite";
import { isWord, skillOf, skillOfRule, type Skill } from "./slips";

/*
 * What is learned from every recitation that was checked: where a reader slips,
 * on what, and when each ayah is best recited again. It is worked out and kept
 * in the reader's own browser.
 */

interface Spot {
  /** When it was last recited, and when it is to be again. */
  day: string;
  next: string;
  /** How many times in a row it was without a slip. */
  step: number;
  /** How many slips there were the last time, and whether any was in the words. */
  slips: number;
  mixed?: true;
}
interface Seen {
  heard: number;
  slips: number;
  /** The last words that were slipped on, as "112:1:3 word". */
  words: string[];
}
export interface Taken {
  day: string;
  surah: number;
  from: number;
  to: number;
  words: number;
  clean: number;
}
interface Hifz {
  takes: Taken[];
  spots: Record<string, Spot>;
  skills: Partial<Record<Skill, Seen>>;
}
const store = kept<Hifz>("quran-hifz-ai", { takes: [], spots: {}, skills: {} });
export const useHifz = store.use;
export const forgetHifz = () => store.write({ takes: [], spots: {}, skills: {} });

/** After how many days an ayah comes back, each time that it was without a slip. */
const GAPS = [1, 3, 7, 16, 35, 80];
const later = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return dayName(d);
};

/** Learns from one recitation. `whole` is whether the last ayah was recited to its end. */
export function learn({ surah }: Passage, words: Looked[], mistakes: Mistake[], whole: boolean) {
  if (!words.length) return;
  const was = store.read();
  const now: Hifz = { takes: was.takes, spots: { ...was.spots }, skills: { ...was.skills } };
  const day = dayName();
  const slipsAt = new Map<string, Mistake[]>();
  for (const { at } of words) slipsAt.set(`${at.ayah}:${at.word}`, []);
  for (const m of mistakes)
    for (const { at } of words)
      if ((at.ayah - m.at.ayah || at.word - m.at.word) >= 0 && (at.ayah - m.to.ayah || at.word - m.to.word) <= 0) slipsAt.get(`${at.ayah}:${at.word}`)!.push(m);

  const count = (skill: Skill, heard: number, slips: number, word?: string) => {
    const old = now.skills[skill] ?? { heard: 0, slips: 0, words: [] };
    now.skills[skill] = { heard: old.heard + heard, slips: old.slips + slips, words: word ? [word, ...old.words.filter((w) => w !== word)].slice(0, 6) : old.words };
  };
  for (const { at, text, rules } of words) {
    for (const skill of new Set<Skill>(["words", "letters", "vowels", ...rules.map(skillOfRule)])) count(skill, 1, 0);
    for (const skill of new Set(slipsAt.get(`${at.ayah}:${at.word}`)!.map((m) => skillOf(m.kind)))) count(skill, 0, 1, `${surah}:${at.ayah}:${at.word} ${text}`);
  }

  const last = words[words.length - 1].at.ayah;
  for (const ayah of new Set(words.map((w) => w.at.ayah))) {
    const own = mistakes.filter((m) => m.at.ayah <= ayah && m.to.ayah >= ayah);
    // One that was broken off says nothing of the rest of it, unless it was slipped on.
    if (ayah === last && !whole && !own.length) continue;
    const key = `${surah}:${ayah}`;
    const old = now.spots[key];
    // Said twice in a day, it is still one day.
    const step = own.length ? 0 : old?.day === day && !old.slips ? old.step : (old?.step ?? 0) + 1;
    now.spots[key] = { day, step, slips: own.length, next: later(GAPS[Math.min(step, GAPS.length - 1)]), ...(own.some((m) => isWord(m.kind)) && { mixed: true as const }) };
  }
  const clean = [...slipsAt.values()].filter((s) => !s.length).length;
  now.takes = [...was.takes, { day, surah, from: words[0].at.ayah, to: last, words: words.length, clean }].slice(-60);
  store.write(now);
}

export interface Due extends Passage {
  slips: number;
  /** How many days ago it was last recited. */
  ago: number;
}
/** What is best recited today, the most needed first. Ayahs that follow one another are recited together. */
export function dueOf({ spots }: Hifz, most = 4): Due[] {
  const today = dayName();
  const all = Object.entries(spots)
    .filter(([, s]) => s.next <= today || (s.slips > 0 && s.day < today))
    .map(([key, s]) => ({ at: key.split(":").map(Number), s }))
    .sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1]);
  const runs: Due[] = [];
  for (const { at: [surah, ayah], s } of all) {
    const ago = Math.round((Date.parse(today) - Date.parse(s.day)) / 864e5);
    const run = runs.at(-1);
    if (run && run.surah === surah && run.to === ayah - 1 && run.to - run.from < 9) Object.assign(run, { to: ayah, slips: run.slips + s.slips, ago: Math.max(run.ago, ago) });
    else runs.push({ surah, from: ayah, to: ayah, slips: s.slips, ago });
  }
  return runs.sort((a, b) => b.slips - a.slips || b.ago - a.ago).slice(0, most);
}

/** What is slipped on the most, by how often it comes, once there is enough to tell. */
export function weakest({ skills }: Hifz) {
  return (Object.entries(skills) as [Skill, Seen][])
    .filter(([, s]) => s.slips > 1)
    .sort(([, a], [, b]) => b.slips / b.heard - a.slips / a.heard)[0];
}
/** The ayahs whose words were mixed up, the last first. */
export const mixedUp = ({ spots }: Hifz) =>
  Object.entries(spots).filter(([, s]) => s.mixed).sort(([, a], [, b]) => b.day.localeCompare(a.day)).map(([key]) => key);
