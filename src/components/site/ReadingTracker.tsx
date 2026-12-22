"use client";

import { useEffect } from "react";
import { keepLastRead } from "@/lib/reading";
import { markRead } from "@/lib/record";

/** How long an ayah stays in the middle of the window before it counts as read. */
const DWELL = 2000;

/** Remembers the ayah a reader has reached, and those that have been read. */
export default function ReadingTracker() {
  useEffect(() => {
    let timer = 0;
    const note = () => {
      const rows = document.querySelectorAll<HTMLElement>("[data-ayah]");
      const at = [...rows].find((r) => r.getBoundingClientRect().bottom > 170);
      if (at) keepLastRead(at.dataset.ayah!);
    };
    const scrolled = () => {
      clearTimeout(timer);
      timer = window.setTimeout(note, 500);
    };
    window.addEventListener("scroll", scrolled, { passive: true });

    const since = new Map<string, number>();
    const seen = new IntersectionObserver(
      (rows) => {
        for (const { target, isIntersecting } of rows) {
          const key = (target as HTMLElement).dataset.ayah!;
          if (isIntersecting) since.set(key, performance.now());
          else since.delete(key);
        }
      },
      { rootMargin: "-18% 0px -30% 0px" },
    );
    document.querySelectorAll("[data-ayah]").forEach((row) => seen.observe(row));
    const count = window.setInterval(() => {
      if (document.hidden) return;
      const read = [...since].filter(([, at]) => performance.now() - at > DWELL).map(([key]) => key);
      if (!read.length) return;
      read.forEach((key) => since.set(key, Infinity));
      markRead(read);
    }, 700);

    return () => {
      clearTimeout(timer);
      clearInterval(count);
      seen.disconnect();
      window.removeEventListener("scroll", scrolled);
    };
  }, []);
  return null;
}
