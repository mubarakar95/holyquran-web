export interface WordGroup {
  arabicWords: string[];
  meaning: string | null;
  wordIndices: number[];
  /** Which words of the ayah they are, from 1, without the signs that stand alone. */
  places: number[];
}

// Quranic pause/annotation marks (ۣۖۗۘۙۚۛۜ۟۠ۡۢۤۥۦۧۨ۩۪ۭ۫۬)
// These appear as standalone tokens in Uthmani text and must not consume a meaning slot.
const QURAN_ANNOTATION = /^[\u0656-\u065C\u06D6-\u06ED]+$/;

/** Words with their meanings. A blank meaning belongs to the phrase before it, so its word joins that one. */
export function groupAyahWords(arabicText: string, meanings: string[]): WordGroup[] {
  const tokens = arabicText.split(/\s+/);
  const groups: WordGroup[] = [];
  let meaningIdx = 0;

  tokens.forEach((token, tokenIdx) => {
    // Skip Quranic annotation marks — they don't correspond to a meaning slot
    if (QURAN_ANNOTATION.test(token)) {
      if (groups.length > 0) {
        groups[groups.length - 1].arabicWords.push(token);
        groups[groups.length - 1].wordIndices.push(tokenIdx);
      } else {
        groups.push({ arabicWords: [token], meaning: null, wordIndices: [tokenIdx], places: [] });
      }
      return;
    }

    const meaning = meaningIdx < meanings.length ? meanings[meaningIdx] : null;
    meaningIdx++;

    if (meaning) {
      groups.push({ arabicWords: [token], meaning, wordIndices: [tokenIdx], places: [meaningIdx] });
    } else {
      if (groups.length > 0) {
        groups[groups.length - 1].arabicWords.push(token);
        groups[groups.length - 1].wordIndices.push(tokenIdx);
        groups[groups.length - 1].places.push(meaningIdx);
      } else {
        groups.push({ arabicWords: [token], meaning: null, wordIndices: [tokenIdx], places: [meaningIdx] });
      }
    }
  });
  return groups;
}
