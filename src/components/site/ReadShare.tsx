"use client";

import DotNumber from "@/components/glass/DotNumber";
import { useRecord } from "@/lib/record";
import DotArc from "./DotArc";

/** How much of a surah or a juz has been read. */
export default function ReadShare({ parts }: { parts: { surah: number; from: number; to: number }[] }) {
  const { isRead } = useRecord();
  let read = 0;
  let all = 0;
  for (const { surah, from, to } of parts) {
    for (let a = from; a <= to; a++) {
      all++;
      if (isRead(surah, a)) read++;
    }
  }
  return (
    <div className="flex items-center gap-4">
      <span className="text-[var(--mid)]">
        <DotArc share={read / all} size={92}>
          <span className="text-[var(--foreground)]"><DotNumber text={`${read}`} height={21} /></span>
        </DotArc>
      </span>
      <div>
        <h2 className="text-[16px] font-bold tracking-tight">Read so far</h2>
        <p className="text-[13px] leading-snug text-[var(--muted)] tabular-nums">{read === all ? "All" : read} of {all} ayahs. Each counts once you stay on it or hear it.</p>
      </div>
    </div>
  );
}
