"use client";

import { useLastRead } from "@/lib/reading";
import { useRecord } from "@/lib/record";
import { SURAHS } from "@/lib/surahs";
import Ruler from "./Ruler";

/** The ayahs on the page in a line, each as tall as it is long, filled once read. */
export default function AyahRuler({ ayahs, lengths }: { ayahs: string[]; lengths: number[] }) {
  const { isRead } = useRecord();
  const last = useLastRead();
  const longest = Math.max(...lengths);
  return (
    <Ruler
      label="Ayahs on this page"
      className="on-aura"
      heights={lengths.map((l) => 0.12 + 0.88 * Math.sqrt(l / longest))}
      fill={(i) => {
        const [s, a] = ayahs[i].split(":").map(Number);
        return isRead(s, a) ? 1 : 0;
      }}
      here={last ? ayahs.indexOf(last) : -1}
      text={(i) => `${SURAHS[+ayahs[i].split(":")[0] - 1].name} ${ayahs[i]}`}
      onPick={(i) => {
        // Going to the same ayah twice must scroll twice.
        if (location.hash === `#${ayahs[i]}`) document.getElementById(ayahs[i])?.scrollIntoView();
        else location.hash = ayahs[i];
      }}
    />
  );
}
