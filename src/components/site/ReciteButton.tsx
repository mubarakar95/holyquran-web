"use client";

import Qalam from "@/components/glass/Qalam";
import { SURAHS } from "@/lib/surahs";
import { offerTake } from "@/lib/take";
import { usePlayer } from "./Player";

/** Starts to check a recitation, from an ayah to the last of its surah that is on the page. */
export function useRecite() {
  const { close } = usePlayer();
  return (from: string) => {
    close();
    const [surah, ayah] = from.split(":").map(Number);
    const rows = [...document.querySelectorAll<HTMLElement>(`[data-ayah^="${surah}:"]`)].map((e) => +e.dataset.ayah!.split(":")[1]);
    offerTake({ surah, from: ayah, to: rows.length ? Math.max(...rows) : SURAHS[surah - 1].ayahs });
  };
}

export default function ReciteButton({ from }: { from: string }) {
  const recite = useRecite();
  return (
    <button type="button" className="chip" title="Recite, and have each word checked" onClick={() => recite(from)}>
      <Qalam name="mic" size={18} /> Recite
    </button>
  );
}
