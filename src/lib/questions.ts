/** What a lesson is made of, and how it is marked. The same as in the phone app (lib/core/journey/exercises.dart). */

export interface Meant {
  arabic: string;
  meaning: string;
}
export interface LessonAyah {
  number: number;
  /** As they are written. */
  words: string[];
}
export type Question =
  | { kind: "listen" }
  | { kind: "missing"; ayah: LessonAyah; at: number; options: string[]; answer: number }
  | { kind: "meaning"; arabic: string; options: string[]; answer: number }
  | { kind: "order"; ayah: LessonAyah; words: string[] }
  /** `cue` is the ayah before, where what comes after it is asked for. `whole` is the lesson at its end, which counts twice. */
  | { kind: "recite"; from: number; to: number; hidden: boolean; cue?: LessonAyah; whole?: true };

const OPTIONS = 4;
/** Without the signs for pausing, which would give a word's place away. */
export const bare = (word: string) => word.replace(/[\u06d6-\u06dc\u06de\u06e9]/g, "").trim();
const plain = (meaning: string) => meaning.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

export function shuffled<T>(list: T[]): T[] {
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}
const oneOf = <T,>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];

/** The answer among others, or null where there are too few for it to be fair. */
function among(answer: string, others: string[]) {
  const wrong = shuffled(others).slice(0, OPTIONS - 1);
  if (wrong.length < OPTIONS - 1) return null;
  const options = shuffled([answer, ...wrong]);
  return { options, answer: options.indexOf(answer) };
}

export interface Material {
  ayahs: LessonAyah[];
  /** Words of ayahs near them. */
  near: string[];
  /** Words with what they mean: of the lesson, by ayah, and of ayahs near it. */
  meant: Meant[][];
  meantNear: Meant[];
}

function asked({ ayahs, near, meant, meantNear }: Material, count: number): Question[] {
  const all = [...new Set([...near, ...ayahs.flatMap((a) => a.words)].map(bare))];
  const meanings = new Map([...meantNear, ...meant.flat()].filter((m) => plain(m.meaning)).map((m) => [plain(m.meaning), m]));
  const gone = new Set<string>();
  const fresh = (name: string) => !gone.has(name) && !!gone.add(name);

  const makers: ((i: number) => Question | null)[] = [
    (i) => {
      const ayah = ayahs[i];
      // Of a single word, nothing would be left.
      if (ayah.words.length < 2) return null;
      const at = oneOf(ayah.words.map((_, w) => w).filter((w) => !gone.has(`missing ${i} ${w}`)));
      if (at === undefined || !fresh(`missing ${i} ${at}`)) return null;
      const word = bare(ayah.words[at]);
      const found = among(word, all.filter((w) => w !== word));
      return found && { kind: "missing", ayah, at, ...found };
    },
    (i) => {
      const one = oneOf((meant[i] ?? []).filter((m) => plain(m.meaning) && !gone.has(`meaning ${bare(m.arabic)}`)));
      if (!one || !fresh(`meaning ${bare(one.arabic)}`)) return null;
      // Nothing that means the same, nor that the same word means elsewhere.
      const others = [...meanings].filter(([name, m]) => name !== plain(one.meaning) && bare(m.arabic) !== bare(one.arabic)).map(([, m]) => m.meaning);
      const found = among(one.meaning, others);
      return found && { kind: "meaning", arabic: bare(one.arabic), ...found };
    },
    (i) => {
      const ayah = ayahs[i];
      const right = ayah.words.map(bare);
      if (right.length < 3 || right.length > 8 || !fresh(`order ${i}`)) return null;
      const words = shuffled(right);
      // Already in order, it would be no question.
      if (words.join(" ") === right.join(" ")) words.push(words.shift()!);
      return { kind: "order", ayah, words };
    },
  ];
  const found: Question[] = [];
  // Ayah after ayah, and kind after kind, so that none is asked about all the time.
  for (let i = 0; found.length < count && i < count * 6; i++) {
    const one = makers[i % 3]((i + Math.floor(i / 3)) % ayahs.length);
    if (one) found.push(one);
  }
  return found;
}

/**
 * At first a lesson is heard, asked about, and read aloud. Once it was learned,
 * an ayah is recited from the one before it, and then all of it from memory.
 */
export function questionsOf(from: Material, level: number, reciting: boolean): Question[] {
  const { ayahs } = from;
  const [first, last] = [ayahs[0].number, ayahs.at(-1)!.number];
  const begin: Question[] = level ? [] : [{ kind: "listen" }];
  if (!reciting) return [...begin, ...asked(from, 6)];
  const whole: Question = { kind: "recite", from: first, to: last, hidden: level > 0, whole: true };
  if (!level) return [...begin, ...asked(from, 5), whole];
  const next = oneOf(ayahs.slice(1));
  return [
    ...asked(from, 4),
    ...(next ? [{ kind: "recite", from: next.number, to: next.number, hidden: true, cue: ayahs[next.number - first - 1] } satisfies Question] : []),
    whole,
  ];
}

/** The share of a lesson that was right, each part by its weight. */
export function scoreOf(results: { score: number; weight: number }[], level: number, skipped: boolean) {
  const all = results.reduce((n, r) => n + r.weight, 0);
  const score = all ? results.reduce((n, r) => n + r.score * r.weight, 0) / all : 0;
  // That it is held by heart only reciting shows. Without it a lesson keeps its level and does not rise.
  return skipped && level ? Math.min(score, 0.79) : score;
}
