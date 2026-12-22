"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** Today in both calendars, by the reader's own clock. */
export default function Today() {
  const text = useSyncExternalStore(
    never,
    () => {
      const now = new Date();
      const day = { weekday: "long", day: "numeric", month: "long" } as const;
      const hijri = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" });
      const of = Object.fromEntries(hijri.formatToParts(now).map((p) => [p.type, p.value]));
      return `${now.toLocaleDateString("en-GB", day)}, ${of.day} ${of.month} ${of.year ?? of.relatedYear}`;
    },
    () => "",
  );
  return <p className="min-h-6 text-[15px] text-[var(--muted)]">{text}</p>;
}
