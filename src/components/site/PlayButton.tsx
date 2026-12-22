"use client";

import { LitButton } from "@/components/glass/kit";
import { usePlayer } from "./Player";

/** Recites a surah or a juz, from the ayah given to the last on the page. */
export default function PlayButton({ from, what }: { from: string; what: string }) {
  const { current, playing, toggle } = usePlayer();
  // While it plays, it is whatever has been reached that is paused.
  const on = playing && !!current;
  return (
    <LitButton icon={on ? "pause" : "play"} onClick={() => toggle(on ? current : from)}>
      {on ? "Pause" : `Play ${what}`}
    </LitButton>
  );
}
