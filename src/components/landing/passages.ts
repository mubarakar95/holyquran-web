const run = (surah: number, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `${surah}:${from + i}`);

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
