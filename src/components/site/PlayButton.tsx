"use client";

import { LitButton } from "@/components/glass/kit";
import { usePlayer } from "./Player";

/** Recites a surah or a juz, from the ayah given to the last on the page. */
export default function PlayButton({ from, what }: { from: string; what: string }) {
  const { current, playing, toggle } = usePlayer();
  // While it plays, it is whatever has been reached that is paused. Another surah may be playing.
  const on = playing && !!current && (what === "juz" || current.split(":")[0] === from.split(":")[0]);
  return (
    <LitButton icon={on ? "pause" : "play"} onClick={() => toggle(on ? current : from)}>
      {on ? "Pause" : `Play ${what}`}
    </LitButton>
  );
}
