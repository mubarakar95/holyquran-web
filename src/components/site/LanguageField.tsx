"use client";

import Qalam from "@/components/glass/Qalam";
import { speak, TONGUES, useTongue } from "@/lib/tongue";

/** Chooses the language of the meanings, on the mushaf and on every other page. */
export default function LanguageField() {
  const { code, by, words } = useTongue();
  return (
    <div>
      <label className="field">
        <Qalam name="globe" size={19} />
        <select aria-label="Language" value={code} onChange={(e) => speak(e.target.value)}>
          {TONGUES.map((t) => <option key={t.code} value={t.code}>{t.name === t.english ? t.name : `${t.name} (${t.english})`}</option>)}
        </select>
        <Qalam name="chevronDown" size={18} />
      </label>
      <p className="px-2 pt-2 text-[13px] leading-snug text-[var(--muted)]">
        {by}.{!words && " The meanings of single words are in English."}
      </p>
    </div>
  );
}
