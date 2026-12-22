"use client";

import { useSyncExternalStore } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { dayName, useRecord } from "@/lib/record";

const TALL = 7;
const never = () => () => {};

/** The ayahs read on each of the last seven days, in dots. */
export default function ThisWeek({ className = "" }: { className?: string }) {
  const { days } = useRecord();
  // The server does not know what day it is for the reader.
  const today = useSyncExternalStore(never, () => dayName(), () => "");
  const week = Array.from({ length: 7 }, (_, i) => {
    const [y, m, d] = (today || "2024-01-07").split("-").map(Number);
    const date = new Date(y, m - 1, d - 6 + i);
    return { read: today ? days[dayName(date)] ?? 0 : 0, letter: today ? date.toLocaleDateString("en", { weekday: "short" }) : "" };
  });
  const most = Math.max(TALL, ...week.map((d) => d.read));
  const sum = week.reduce((n, d) => n + d.read, 0);

  return (
    <section className={`card flex flex-col p-4 ${className}`} aria-label="This week">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold tracking-tight">This week</h2>
          <p className="text-[13px] text-[var(--muted)]">{sum ? "ayahs read" : "Ayahs you read are counted here"}</p>
        </div>
        <DotNumber text={sum.toLocaleString("en")} height={28} />
      </div>
      <ol className="mt-auto grid grid-cols-7 gap-1 pt-3">
        {week.map((d, i) => {
          const lit = d.read ? Math.max(1, Math.round((d.read / most) * TALL)) : 0;
          return (
            <li key={i} className="flex flex-col items-center gap-1" title={`${d.read} ayahs`}>
              {Array.from({ length: TALL }, (_, row) => (
                <span key={row} aria-hidden className={`week-dot ${TALL - row <= lit ? "lit" : ""}`} />
              ))}
              <span className={`week-day mt-1.5 text-[12px] ${i === 6 ? "font-bold" : "text-[var(--muted)]"}`}>{d.letter}</span>
              <span className="sr-only">{d.read} ayahs</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
