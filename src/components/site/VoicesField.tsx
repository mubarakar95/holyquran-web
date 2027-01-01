"use client";

import { Segments } from "@/components/glass/kit";
import { setVoices, useVoices } from "@/lib/spoken";

/** Chooses whether the Arabic is heard, the meaning, or both. */
export default function VoicesField() {
  const { tongue, spoken, mode } = useVoices();
  const note = "px-2 text-[13px] leading-snug text-[var(--muted)]";
  if (!spoken) return <p className={note}>There is no recording of the meaning in {tongue.english} yet, so only the Arabic is heard.</p>;
  return (
    <div className="space-y-2">
      <Segments
        label="What is heard"
        options={[{ value: "arabic", label: "Arabic" }, { value: "meaning", label: "Meaning" }, { value: "both", label: "Both" }]}
        value={mode}
        onChange={setVoices}
      />
      <p className={note}>{mode === "both" ? `Each ayah in ${tongue.english}, then in Arabic. ` : ""}The meaning in {tongue.english} is read by {spoken.reader}.</p>
    </div>
  );
}
