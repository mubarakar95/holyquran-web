import type { Mistake, MistakeKind, Rule, SoundKind, WordKind } from "./recite";

/** What the check can find, and how it is told to a reader. */

export type Skill = "words" | "letters" | "vowels" | "shadda" | "madd" | "ghunna" | "qalqalah" | "heavy";
export const SKILLS: { id: Skill; name: string; arabic: string; about: string }[] = [
  { id: "words", name: "Words", arabic: "كلمة", about: "Left out, added, or another in its place" },
  { id: "letters", name: "Letters", arabic: "ح ه", about: "Each from its own place in the mouth" },
  { id: "vowels", name: "Vowels", arabic: "ـَ ـِ ـُ", about: "Fatha, kasra and damma, short and long" },
  { id: "shadda", name: "Shadda", arabic: "ـّ", about: "A letter that is said twice" },
  { id: "madd", name: "Madd", arabic: "آ", about: "How many counts a long sound is held" },
  { id: "ghunna", name: "Ghunna", arabic: "نّ مّ", about: "The hum of noon and meem, two counts" },
  { id: "qalqalah", name: "Qalqalah", arabic: "ق ط ب ج د", about: "The echo of five letters at rest" },
  { id: "heavy", name: "Heavy letters", arabic: "ص ض ط", about: "Full in the mouth, or light" },
];

const WORDS: Record<WordKind, string> = { wrong_word: "Different word", omitted_word: "Left out", added_word: "Extra word", skipped_passage: "Passage skipped" };
export const isWord = (kind: MistakeKind): kind is WordKind => kind in WORDS;
const SOUNDS: Partial<Record<SoundKind, [Skill, string]>> = {
  short_vowel: ["vowels", "Another vowel"],
  long_vowel: ["vowels", "Another long vowel"],
  vowel_length: ["vowels", "Long and short"],
  missing_shadda: ["shadda", "Shadda not heard"],
  madd_natural: ["madd", "Length of the madd"],
  ghunna: ["ghunna", "Ghunna cut short"],
  qalqalah: ["qalqalah", "Qalqalah not heard"],
  tafkheem: ["heavy", "Heavy and light"],
};
export const skillOf = (kind: MistakeKind): Skill => (isWord(kind) ? "words" : (SOUNDS[kind]?.[0] ?? "letters"));
export const titleOf = (kind: MistakeKind) => (isWord(kind) ? WORDS[kind] : (SOUNDS[kind]?.[1] ?? "Another letter"));

export const RULES: Record<Rule, string> = {
  shadda: "Shadda",
  ghunna: "Ghunna, 2 counts",
  qalqalah: "Qalqalah",
  heavy: "Heavy letter",
  tabii: "Madd, 2 counts",
  munfasil: "Madd munfasil",
  muttasil: "Madd muttasil, 4 to 5 counts",
  lazim: "Madd lazim, 6 counts",
  aarid: "Madd at a stop, 2 to 6 counts",
  leen: "Madd leen",
};
export const skillOfRule = (rule: Rule): Skill => (rule === "shadda" || rule === "ghunna" || rule === "qalqalah" || rule === "heavy" ? rule : "madd");

/** The signs of the reference that are not letters as they are written. */
const NAMES: Record<string, string> = {
  a: "fatha", i: "kasra", u: "damma", ā: "long alif", ī: "long ya", ū: "long waw",
  ɫ: "a heavy ل", ʀ: "a heavy ر", ŋ: "ن", ɱ: "م", Q: "ق", T: "ط", B: "ب", J: "ج", D: "د",
};
const nameOf = (sign: string) => NAMES[sign] ?? sign;

/** What there is to do about a letter that was taken for another. */
const PLACES: Partial<Record<SoundKind, string>> = {
  consonant_h_ha: "ح comes from the middle of the throat, ه from its deepest part.",
  consonant_ain_hamza: "ع comes from the middle of the throat, ء from its deepest part.",
  consonant_sad_sin: "ص is heavy and س is light, from the same place.",
  consonant_dad_dal: "ض comes from the side of the tongue and is heavy. د comes from its tip.",
  consonant_ta_ta: "ط is heavy and ت is light, from the same place.",
  consonant_qaf_kaf: "ق comes from the very back of the tongue and is heavy. ك is a little before it, and light.",
  consonant_dhal_zay: "For ذ the tip of the tongue touches the edge of the front teeth. ز is a clear hiss behind them.",
  consonant_tha_sin: "For ث the tip of the tongue touches the edge of the front teeth. س is a clear hiss behind them.",
  consonant_zha_dhal: "ظ and ذ share one place. ظ is heavy, ذ is light.",
  consonant_kha_ha: "خ comes from the top of the throat, ح from its middle.",
  consonant_shin_sin: "ش spreads from the middle of the tongue. س is a narrow hiss at its tip.",
};

/** The one place where two spellings part, if they part in only one. */
function parting(want: string, heard: string): [string, string] | null {
  let a = 0;
  while (a < want.length && want[a] === heard[a]) a++;
  let b = 0;
  while (b < want.length - a && b < heard.length - a && want.at(-1 - b) === heard.at(-1 - b)) b++;
  const [x, y] = [want.slice(a, want.length - b), heard.slice(a, heard.length - b)];
  return x.length < 2 && y.length < 2 && x + y ? [x, y] : null;
}

/** What was heard, and what helps, in a sentence each. */
export function explain({ kind, want, heard }: Mistake): { text: string; tip?: string } {
  if (kind === "omitted_word") return { text: "It was not heard." };
  if (kind === "skipped_passage") return { text: "These words were passed over." };
  if (kind === "wrong_word") return { text: "Another word was heard here." };
  if (kind === "added_word") return { text: "A word was heard here that is not in the ayah." };
  if (kind === "madd_natural") return { text: "It was not held as long as it should be.", tip: "A count is as long as a short vowel in your own pace." };
  const part = want && heard ? parting(want, heard) : null;
  const between = part && (part[0] && part[1] ? `${nameOf(part[1])} was heard where ${nameOf(part[0])} belongs.` : part[0] ? `${nameOf(part[0])} was not heard.` : `${nameOf(part[1])} was heard, and is not in the word.`);
  const said = between ? between[0].toUpperCase() + between.slice(1) : null;
  if (kind === "missing_shadda") return { text: "A letter that is said twice was heard once.", tip: "Lean on it before you go on." };
  if (kind === "ghunna") return { text: "The hum was let go too soon.", tip: "Hold it through the nose for two counts." };
  if (kind === "qalqalah") return { text: "The letter was closed without its echo.", tip: "Let ق ط ب ج د spring back lightly when they have no vowel." };
  if (kind === "tafkheem") return { text: said ?? "A heavy letter was light, or a light one heavy.", tip: "For a heavy letter the back of the tongue rises." };
  return { text: said ?? "It did not sound as it is written.", tip: PLACES[kind] };
}

/** What was measured of a long madd. Good reciters mostly held them more than 1.6 times as long, but it is not always heard right. */
export function measured(held: number, rules: Rule[]): string {
  const times = held < 1.05 ? "no longer than" : `${held} times as long as`;
  return `As far as it could hear, you held the madd ${times} your ordinary one.${held < 1.5 ? ` Listen to it again: it is held for ${rules.includes("lazim") ? "6" : "4 to 5"} counts, and an ordinary one for 2.` : ""}`;
}
