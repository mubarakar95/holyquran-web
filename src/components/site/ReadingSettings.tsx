"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { IconButton, Segments, SwitchRow, TINTS } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import { useTheme } from "@/components/glass/useTheme";
import { auraStyle } from "@/lib/aura";
import { ARABIC_SIZES, MEANING_SIZES } from "@/lib/prefs";
import { setPrefs, usePrefs } from "@/lib/reading";
import { wearTheme } from "@/lib/theme";
import { EDITIONS } from "@/lib/translations";
import { RECITERS } from "@/lib/types";
import LanguageField from "./LanguageField";
import { usePlayer } from "./Player";
import VoicesField from "./VoicesField";

/** A button that opens the settings for reading on the site. */
export default function ReadingSettings({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton icon="tune" label="Reading settings" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)} />
      {open && createPortal(<Sheet onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function Sheet({ onClose }: { onClose: () => void }) {
  const theme = useTheme();
  const prefs = usePrefs();
  const { reciter, setReciter } = usePlayer();

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", key);
    };
  }, [onClose]);

  return (
    <div className="scrim" style={auraStyle("sky")} onClick={onClose}>
      <div role="dialog" aria-modal aria-label="Reading settings" className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between pt-1 pr-4 pb-2 pl-6">
          <h2 className="title">Reading settings</h2>
          <IconButton icon="close" size={19} label="Close" autoFocus onClick={onClose} />
        </div>
        <div className="sheet-body space-y-3">
          <Segments
            label="Theme"
            options={[{ value: "light", label: "Light" }, { value: "creme", label: "Creme" }, { value: "dark", label: "Dark" }]}
            value={theme}
            onChange={wearTheme}
          />
          <section className="card space-y-3 p-3.5">
            <h3 className="flex items-center gap-2 text-[14px] font-semibold"><Qalam name="translate" size={18} />Language</h3>
            <LanguageField />
          </section>
          <div className="card overflow-hidden">
            <SwitchRow icon="translate" tint={TINTS.older} label="English" note={EDITIONS.en.by} checked={prefs.en} onChange={() => setPrefs({ en: !prefs.en })} />
            <SwitchRow icon="translate" tint={TINTS.fresh} label="Malayalam" note={EDITIONS.ml.by} checked={prefs.ml} onChange={() => setPrefs({ ml: !prefs.ml })} />
            <SwitchRow icon="text" tint={TINTS.plum} label="Arabic only" note="Ayahs run on, without translations" checked={prefs.flow} onChange={() => setPrefs({ flow: !prefs.flow })} />
          </div>
          <div className="card space-y-1 p-3.5">
            <Size name="Arabic size" value={prefs.arabic} range={ARABIC_SIZES} onChange={(arabic) => setPrefs({ arabic })} />
            <Size name="Translation size" value={prefs.meaning} range={MEANING_SIZES} onChange={(meaning) => setPrefs({ meaning })} />
            <p lang="ar" className="arabic ayah-arabic pt-2 !text-center">بِسۡمِ ٱللَّهِ</p>
          </div>
          <section className="card space-y-3 p-3.5">
            <h3 className="flex items-center gap-2 text-[14px] font-semibold"><Qalam name="headphones" size={18} />What is heard</h3>
            <VoicesField />
          </section>
          <label className="field">
            <Qalam name="headphones" size={19} />
            <select aria-label="Reciter" value={reciter.id} onChange={(e) => setReciter(e.target.value)}>
              {RECITERS.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <Qalam name="chevronDown" size={18} />
          </label>
        </div>
      </div>
    </div>
  );
}

function Size({ name, value, range, onChange }: { name: string; value: number; range: typeof ARABIC_SIZES; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-1 pl-2 text-[15px]">
      <span className="flex-1">{name}</span>
      <button type="button" className="icon-btn text-[14px] font-bold" aria-label={`Smaller: ${name}`} disabled={value <= range.min} onClick={() => onChange(value - range.step)}>
        A
      </button>
      <span className="w-7 text-center text-[13px] text-[var(--muted)] tabular-nums">{value}</span>
      <button type="button" className="icon-btn text-[20px] font-bold" aria-label={`Larger: ${name}`} disabled={value >= range.max} onClick={() => onChange(value + range.step)}>
        A
      </button>
    </div>
  );
}
