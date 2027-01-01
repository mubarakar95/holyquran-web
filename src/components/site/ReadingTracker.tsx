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
      const top = document.getElementById("text")?.getBoundingClientRect().top ?? 0;
      const at = [...rows].find((r) => r.getBoundingClientRect().bottom > Math.max(0, top) + 90);
      if (at) keepLastRead(at.dataset.ayah!);
    };
    const scrolled = (e: Event) => {
      if (e.target !== document && (e.target as Element).id !== "text") return;
      clearTimeout(timer);
      timer = window.setTimeout(note, 500);
    };
    // The page on a phone, and a part of it elsewhere, which only capturing hears.
    const heard = { capture: true, passive: true };
    document.addEventListener("scroll", scrolled, heard);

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
    // The last ayahs cannot be scrolled up to the middle. They count once the end is reached.
    const shown = new Set<string>();
    const ending = new Map<string, number>();
    const inView = new IntersectionObserver(
      (rows) => rows.forEach(({ target, isIntersecting }) => shown[isIntersecting ? "add" : "delete"]((target as HTMLElement).dataset.ayah!)),
      { threshold: 0.6 },
    );
    const atEnd = () => {
      const text = document.getElementById("text");
      // The part of the page that scrolls, or on a phone the page, which goes on below the text.
      if (text && /auto|scroll/.test(getComputedStyle(text).overflowY)) return text.scrollTop + text.clientHeight >= text.scrollHeight - 4;
      const last = [...document.querySelectorAll("[data-ayah]")].at(-1);
      return !!last && last.getBoundingClientRect().bottom <= innerHeight;
    };
    document.querySelectorAll("[data-ayah]").forEach((row) => (seen.observe(row), inView.observe(row)));
    const count = window.setInterval(() => {
      if (document.hidden) return;
      if (!atEnd()) ending.clear();
      else for (const key of shown) if (!since.has(key) && !ending.has(key)) ending.set(key, performance.now());
      const read = [...since, ...ending].filter(([, at]) => performance.now() - at > DWELL).map(([key]) => key);
      if (!read.length) return;
      read.forEach((key) => (since.has(key) ? since : ending).set(key, Infinity));
      markRead(read);
    }, 700);

    return () => {
      clearTimeout(timer);
      clearInterval(count);
      seen.disconnect();
      inView.disconnect();
      document.removeEventListener("scroll", scrolled, heard);
    };
  }, []);
  return null;
}
