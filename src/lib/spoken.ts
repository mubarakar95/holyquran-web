import { kept } from "./reading";
import { SPOKEN, type Spoken } from "./recordings";
import { useTongue } from "./tongue";
import type { AudioMode } from "./types";

const voices = kept<AudioMode>("quran-voices", "arabic");
export const setVoices = voices.write;

/** What is heard: the Arabic, the meaning, or both. In a language with no recording it is the Arabic. */
export function useVoices() {
  const tongue = useTongue();
  const spoken: Spoken | null = SPOKEN[tongue.code] ?? null;
  const chosen = voices.use();
  return { tongue, spoken, mode: spoken ? chosen : ("arabic" as AudioMode) };
}

export const AUDIO_MODES: AudioMode[] = ["arabic", "meaning", "both"];
/** Short, for a button: "En", "Ar" or "En+Ar". */
export function shortMode(mode: AudioMode, code: string) {
  const own = code[0].toUpperCase() + code.slice(1);
  return mode === "arabic" ? "Ar" : mode === "meaning" ? own : `${own}+Ar`;
}
export const modeName = (mode: AudioMode, language: string) =>
  mode === "arabic" ? "Arabic" : mode === "meaning" ? language : `${language}, then Arabic`;
