"use client";

import { useEffect } from "react";
import { keepLastRead } from "@/lib/reading";

/** Remembers the ayah a reader has scrolled to, for going on from there another day. */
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
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", scrolled);
    };
  }, []);
  return null;
}
