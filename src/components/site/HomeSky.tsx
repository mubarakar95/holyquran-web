"use client";

import Sky from "@/components/glass/Sky";
import { auraOfSurah } from "@/lib/aura";
import { useLastRead } from "@/lib/reading";

/** Of the colour of the surah the reader is in, as the stage is. */
export default function HomeSky() {
  const last = useLastRead();
  return <Sky aura={auraOfSurah(last ? +last.split(":")[0] : 1)} />;
}
