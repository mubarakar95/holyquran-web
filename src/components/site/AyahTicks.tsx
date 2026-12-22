"use client";

import { useRecord } from "@/lib/record";
import ScrollRuler from "./ScrollRuler";

/** The scrollbar of a page of ayahs. Those that have been read are filled. */
export default function AyahTicks({ ayahs, sizes }: { ayahs: string[]; sizes: number[] }) {
  const { isRead } = useRecord();
  const longest = Math.max(...sizes);
  return (
    <ScrollRuler
      scroller="text"
      items=".ayah"
      label="Ayahs on this page"
      className="on-right"
      lengths={sizes.map((l) => 0.16 + 0.84 * Math.sqrt(l / longest))}
      names={ayahs}
      fill={ayahs.map((k) => {
        const [s, a] = k.split(":").map(Number);
        return isRead(s, a) ? 1 : 0;
      })}
    />
  );
}
