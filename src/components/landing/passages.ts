export const run = (surah: number, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `${surah}:${from + i}`);

/** What is recited by the Earth, and goes round it word by word: "with hardship goes ease" and on to the end of it, the surah before it, and then its beginning. */
export const TERRACE = [...run(94, 5, 8), ...run(93, 1, 11), ...run(94, 1, 4)];

/** What each voice recites in the court, in the order of RECITERS. No two have the same. */
export const COURT: string[][] = [
  run(55, 1, 4),
  ["2:152"],
  ["59:22"],
  ["67:1"],
  ["13:28"],
  ["36:58"],
  run(89, 27, 30),
  ["39:53"],
  ["40:60"],
  run(20, 25, 28),
];
