"use client";

import Qalam from "@/components/glass/Qalam";

/** Goes to an ayah of the surah on the page. */
export default function AyahJump({ surah, ayahs }: { surah: number; ayahs: number }) {
  return (
    <label className="field ayah-jump">
      <select
        aria-label="Go to ayah"
        value=""
        onChange={(e) => {
          location.hash = `${surah}:${e.target.value}`;
        }}
      >
        <option value="" disabled>Go to ayah</option>
        {Array.from({ length: ayahs }, (_, i) => <option key={i} value={i + 1}>Ayah {i + 1}</option>)}
      </select>
      <Qalam name="chevronDown" size={18} />
    </label>
  );
}
