import { useSyncExternalStore } from "react";
import type { QalamName } from "@/components/glass/Qalam";
import type { AuraName } from "@/lib/aura";
import type { Track } from "@/lib/lessons";

/** How each strand of a day is named and lit, the same as in the phone app. */
export const LOOKS: Record<Track, { name: string; term: string; aura: AuraName; icon: QalamName }> = {
  fresh: { name: "New", term: "Sabaq", aura: "orchid", icon: "add" },
  recent: { name: "Recent", term: "Sabqi", aura: "clay", icon: "replay" },
  older: { name: "Older", term: "Manzil", aura: "sage", icon: "layers" },
};
export const count = (n: number, one: string) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;

const never = () => () => {};
/** What is kept in the browser, and what day it is, the server cannot know. */
export const useHere = () => useSyncExternalStore(never, () => true, () => false);
