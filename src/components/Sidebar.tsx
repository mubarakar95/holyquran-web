"use client";

import { useState, useEffect, useRef } from "react";
import { TOTAL_PAGES, JUZ_DATA, Reciter, RECITERS } from "@/lib/types";
import DownloadManager from "@/components/DownloadManager";
import AuraCard from "@/components/glass/AuraCard";
import LanguageField from "@/components/site/LanguageField";
import VoicesField from "@/components/site/VoicesField";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { Bead, IconButton, IconTile, LitButton, Segments, Spinner, SwitchRow, TINTS } from "@/components/glass/kit";

interface SidebarProps {
  isOpen: boolean;
  tab: "navigate" | "settings";
  onTabChange: (tab: "navigate" | "settings") => void;
  onClose: () => void;
  onGoToPage: (page: number) => void;
  currentPage: number;
  showWordByWord: boolean;
  onToggleWordByWord: () => void;
  showSwipeWBW: boolean;
  onToggleSwipe: () => void;
  showTranslation: boolean;
  onToggleTranslation: () => void;
  audioVisible: boolean;
  onToggleAudioVisible: () => void;
  twoPageMode: boolean;
  disableTwoPageMode?: boolean;
  onToggleTwoPageMode: () => void;
  mlFontSize: number;
  onMlFontSizeChange: (fn: (prev: number) => number) => void;
  arFontSize: number;
  onArFontSizeChange: (fn: (prev: number) => number) => void;
  lineHeight: number;
  onLineHeightChange: (fn: (prev: number) => number) => void;
  surahName?: string;
  juzNumber?: number;
  reciter?: Reciter;
  onReciterChange?: (reciter: Reciter) => void;
  theme?: "light" | "creme" | "dark";
  onThemeChange?: (theme: "light" | "creme" | "dark") => void;
  hoverDelay: number;
  onHoverDelayChange: (delay: number) => void;
  hoverFontSize: number;
  onHoverFontSizeChange: (size: number) => void;
}

interface SurahItem {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

const surahPageMap: Record<number, number> = {
  1: 1, 2: 2, 3: 22, 4: 77, 5: 106, 6: 128, 7: 151, 8: 177, 9: 187,
  10: 208, 11: 221, 12: 235, 13: 250, 14: 255, 15: 262, 16: 267, 17: 282,
  18: 293, 19: 305, 20: 312, 21: 322, 22: 332, 23: 342, 24: 350, 25: 359,
  26: 367, 27: 377, 28: 385, 29: 394, 30: 404, 31: 411, 32: 415, 33: 418,
  34: 428, 35: 434, 36: 440, 37: 446, 38: 453, 39: 458, 40: 467, 41: 477,
  42: 483, 43: 489, 44: 496, 45: 499, 46: 502, 47: 507, 48: 511, 49: 515,
  50: 518, 51: 522, 52: 526, 53: 528, 54: 531, 55: 531, 56: 534, 57: 537,
  58: 540, 59: 543, 60: 545, 61: 548, 62: 549, 63: 551, 64: 552, 65: 554,
  66: 555, 67: 557, 68: 559, 69: 562, 70: 564, 71: 567, 72: 569, 73: 571,
  74: 573, 75: 577, 76: 578, 77: 580, 78: 582, 79: 584, 80: 585, 81: 587,
  82: 588, 83: 589, 84: 591, 85: 592, 86: 593, 87: 594, 88: 594, 89: 595,
  90: 596, 91: 597, 92: 597, 93: 598, 94: 598, 95: 599, 96: 599, 97: 600,
  98: 600, 99: 600, 100: 600, 101: 601, 102: 601, 103: 601, 104: 601,
  105: 601, 106: 602, 107: 602, 108: 602, 109: 603, 110: 603, 111: 603,
  112: 604, 113: 604, 114: 604,
};

export default function Sidebar({
  isOpen,
  tab: activeTab,
  onTabChange: setActiveTab,
  onClose,
  onGoToPage,
  currentPage,
  showWordByWord,
  onToggleWordByWord,
  showSwipeWBW,
  onToggleSwipe,
  showTranslation,
  onToggleTranslation,
  audioVisible,
  onToggleAudioVisible,
  twoPageMode,
  disableTwoPageMode = false,
  onToggleTwoPageMode,
  mlFontSize,
  onMlFontSizeChange,
  arFontSize,
  onArFontSizeChange,
  lineHeight,
  onLineHeightChange,
  surahName,
  juzNumber,
  reciter,
  onReciterChange,
  theme = "light",
  onThemeChange,
  hoverDelay,
  onHoverDelayChange,
  hoverFontSize,
  onHoverFontSizeChange,
}: SidebarProps) {
  const [navTab, setNavTab] = useState<"surah" | "juz" | "page">("surah");
  const [surahs, setSurahs] = useState<SurahItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [pageInput, setPageInput] = useState(currentPage.toString());
  const fetchedRef = useRef(false);
  const [showDownloads, setShowDownloads] = useState(false);

  // Gemini API key — stored per-browser in localStorage
  const [geminiKey, setGeminiKey] = useState("");
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [geminiKeySaved, setGeminiKeySaved] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("gemini-api-key") || "";
    setGeminiKey(stored);
    setGeminiKeyInput(stored);
  }, []);

  const saveGeminiKey = () => {
    const trimmed = geminiKeyInput.trim();
    localStorage.setItem("gemini-api-key", trimmed);
    setGeminiKey(trimmed);
    setGeminiKeySaved(true);
    setTimeout(() => setGeminiKeySaved(false), 2000);
  };

  const clearGeminiKey = () => {
    localStorage.removeItem("gemini-api-key");
    setGeminiKey("");
    setGeminiKeyInput("");
  };


  useEffect(() => {
    if (isOpen && !fetchedRef.current) {
      setLoading(true);
      fetch("https://api.alquran.cloud/v1/surah")
        .then((res) => res.json())
        .then((data) => {
          setSurahs(data.data);
          fetchedRef.current = true;
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  const handleGoToPage = (page: number) => {
    onGoToPage(page);
    onClose();
  };

  const goToTypedPage = () => {
    const page = parseInt(pageInput);
    if (page >= 1 && page <= TOTAL_PAGES) handleGoToPage(page);
  };

  const currentSurah = surahs.findLast((s) => surahPageMap[s.number] <= currentPage)?.number;
  const currentJuz = JUZ_DATA.findLast((j) => j.startPage <= currentPage)?.number;

  return (
    <>
      {isOpen && <div className="scrim z-40" onClick={onClose} />}

      <div
        role="dialog"
        aria-label="Menu"
        className="glass menu"
        style={{
          transform: isOpen ? "none" : "translateX(110%)",
          visibility: isOpen ? "visible" : "hidden",
          transitionDelay: isOpen ? "0s" : "0s, 0.42s",
        }}
      >
        <div className="flex flex-col gap-3 px-3 pt-3 pb-2">
          <div className="flex items-center justify-between pl-2">
            <h2 className="title">Menu</h2>
            <IconButton icon="close" size={19} label="Close sidebar" onClick={onClose} />
          </div>
          <Segments
            label="Menu"
            options={[{ value: "navigate", label: "Navigate" }, { value: "settings", label: "Settings" }]}
            value={activeTab}
            onChange={setActiveTab}
          />
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 pt-1 pb-[calc(14px+env(safe-area-inset-bottom,0px))]">
          <div className="grid grid-cols-2 gap-2">
            <Place href="/learn" aura="sage" icon="cards" title="Learn" note="Vocabulary" onClick={onClose} />
            <Place href="/mushtabihat" aura="orchid" icon="compare" title="Mushtabihat" note="Similar verses" onClick={onClose} />
          </div>

          {activeTab === "navigate" && (
            <>
              <Segments
                label="Go by"
                options={[{ value: "surah", label: "Surah" }, { value: "juz", label: "Juz" }, { value: "page", label: "Page" }]}
                value={navTab}
                onChange={setNavTab}
              />

              {navTab === "surah" &&
                (loading ? (
                  <div className="flex justify-center py-12"><Spinner label="Loading surahs" /></div>
                ) : (
                  <div className="card overflow-hidden">
                    {surahs.map((surah) => (
                      <Entry
                        key={surah.number}
                        number={surah.number}
                        name={surah.englishName}
                        note={`${surah.numberOfAyahs} ayahs`}
                        arabic={surah.name}
                        here={surah.number === currentSurah}
                        onClick={() => handleGoToPage(surahPageMap[surah.number] || 1)}
                      />
                    ))}
                  </div>
                ))}

              {navTab === "juz" && (
                <div className="card overflow-hidden">
                  {JUZ_DATA.map((juz) => (
                    <Entry
                      key={juz.number}
                      number={juz.number}
                      name={juz.nameEn}
                      note={`Page ${juz.startPage}`}
                      arabic={juz.name}
                      here={juz.number === currentJuz}
                      onClick={() => handleGoToPage(juz.startPage)}
                    />
                  ))}
                </div>
              )}

              {navTab === "page" && (
                <div className="card flex flex-col gap-4 p-5">
                  <label htmlFor="go-to-page" className="eyebrow text-center">
                    Go to page (1–{TOTAL_PAGES})
                  </label>
                  <input
                    id="go-to-page"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={TOTAL_PAGES}
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") goToTypedPage(); }}
                    className="display w-full rounded-[20px] bg-[var(--track)] py-3 text-center tabular-nums"
                  />
                  <LitButton onClick={goToTypedPage}>Go</LitButton>
                </div>
              )}
            </>
          )}

          {activeTab === "settings" && (
            <>
              {surahName && (
                <p className="px-2 text-[14px] font-semibold">
                  {surahName}
                  {juzNumber && <span className="ml-2 font-normal text-[var(--muted)]">Juz {juzNumber}</span>}
                </p>
              )}

              <section className="card space-y-3 p-3.5">
                <Heading icon="translate" text="Language" />
                <LanguageField />
              </section>

              <section className="card space-y-3 p-3.5">
                <Heading icon="moon" text="Theme" />
                <Segments
                  label="Theme"
                  options={[{ value: "light", label: "Light" }, { value: "creme", label: "Creme" }, { value: "dark", label: "Dark" }]}
                  value={theme}
                  onChange={(t) => onThemeChange?.(t)}
                />
              </section>

              <section className="card space-y-3 p-3.5">
                <Heading icon="headphones" text="What is heard" />
                <VoicesField />
              </section>

              <section className="card space-y-3 p-3.5">
                <Heading icon="headphones" text="Reciter" />
                <div className="field">
                  <select
                    aria-label="Reciter"
                    value={reciter?.id}
                    onChange={(e) => {
                      const selected = RECITERS.find((r) => r.id === e.target.value);
                      if (selected && onReciterChange) onReciterChange(selected);
                    }}
                  >
                    {RECITERS.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                  <Qalam name="chevronDown" size={18} />
                </div>
              </section>

              <section className="card overflow-hidden">
                <SwitchRow icon="text" tint={TINTS.fresh} label="Word by Word" checked={showWordByWord} onChange={onToggleWordByWord} />
                <SwitchRow icon="swipe" tint={TINTS.recent} label="Swipe Mode" checked={showSwipeWBW} onChange={onToggleSwipe} />
                <SwitchRow icon="translate" tint={TINTS.older} label="Translation" checked={showTranslation} onChange={onToggleTranslation} />
                <SwitchRow icon="sound" tint={TINTS.plum} label="Audio Player" checked={audioVisible} onChange={onToggleAudioVisible} />
                <SwitchRow
                  icon="mushaf"
                  tint={TINTS.teal}
                  label="Two Page Mode"
                  note={disableTwoPageMode ? "Desktop only" : undefined}
                  checked={twoPageMode && !disableTwoPageMode}
                  onChange={onToggleTwoPageMode}
                  disabled={disableTwoPageMode}
                  title={disableTwoPageMode ? "Two Page Mode is not available on mobile devices" : undefined}
                />
                <button type="button" onClick={() => setShowDownloads(true)} className="row">
                  <IconTile icon="download" tint={TINTS.rose} />
                  <span className="flex-1">Downloads</span>
                  <Qalam name="chevronRight" size={18} />
                </button>
              </section>

              <section className="card space-y-4 p-3.5">
                <Heading icon="tune" text="Text size" />
                <Stepper label="Arabic Font Size" what="Arabic font size" value={arFontSize} step={10} onChange={onArFontSizeChange} />
                <Stepper label="Translation Font Size" what="translation font size" value={mlFontSize} step={10} onChange={onMlFontSizeChange} />
                <Stepper label="Line Height" what="line height" value={lineHeight} step={5} onChange={onLineHeightChange} />
              </section>

              <section className="card space-y-3 p-3.5">
                <Heading icon="target" text="Word Hover Meaning" />
                <Labelled
                  label="Popup Speed"
                  value={hoverDelay === 0 ? "Instant (0ms)" : hoverDelay <= 80 ? "Fast (80ms)" : "Normal (200ms)"}
                >
                  <Segments
                    label="Popup Speed"
                    options={[{ value: 0, label: "Instant" }, { value: 80, label: "Fast" }, { value: 200, label: "Normal" }]}
                    value={hoverDelay}
                    onChange={onHoverDelayChange}
                  />
                </Labelled>
                <Labelled
                  label="Label Size"
                  value={hoverFontSize <= 14 ? "Medium (14px)" : hoverFontSize <= 18 ? "Large (18px)" : "X-Large (22px)"}
                >
                  <Segments
                    label="Label Size"
                    options={[{ value: 14, label: "Medium" }, { value: 18, label: "Large" }, { value: 22, label: "X-Large" }]}
                    value={hoverFontSize}
                    onChange={onHoverFontSizeChange}
                  />
                </Labelled>
              </section>

              <section className="card space-y-3 p-3.5">
                <div className="flex items-center justify-between">
                  <Heading icon="key" text="Gemini API Key" />
                  <span className="flex items-center gap-2 text-[12px] font-semibold">
                    <span
                      className="h-[7px] w-[7px] rotate-45"
                      style={{ background: geminiKey ? "var(--accent)" : "var(--amber)" }}
                    />
                    {geminiKey ? "Saved" : "Not set"}
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed text-[var(--muted)]">
                  Required for live Arabic word highlighting during Malayalam audio. Your key is stored only in this browser and never shared.
                </p>
                <div className="field !pr-1">
                  <input
                    type={showGeminiKey ? "text" : "password"}
                    aria-label="Gemini API key"
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") saveGeminiKey(); }}
                    placeholder="Paste your key…"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <IconButton
                    icon={showGeminiKey ? "eyeOff" : "eye"}
                    size={19}
                    label={showGeminiKey ? "Hide key" : "Show key"}
                    onClick={() => setShowGeminiKey((v) => !v)}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <LitButton
                    icon={geminiKeySaved ? "check" : "key"}
                    className="flex-1"
                    onClick={saveGeminiKey}
                    disabled={!geminiKeyInput.trim()}
                  >
                    {geminiKeySaved ? "Saved!" : "Save Key"}
                  </LitButton>
                  {geminiKey && (
                    <button type="button" onClick={clearGeminiKey} className="chip !min-h-12">
                      Clear
                    </button>
                  )}
                </div>
                <p className="text-[13px] text-[var(--muted)]">
                  Get a free key at{" "}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[var(--foreground)] underline underline-offset-2"
                  >
                    aistudio.google.com
                  </a>
                </p>
              </section>
            </>
          )}
        </div>
      </div>

      {showDownloads && (
        <DownloadManager isOpen={showDownloads} onClose={() => setShowDownloads(false)} />
      )}
    </>
  );
}

/** A door to another screen, lit in the colour of the light there. */
function Place({ href, aura, icon, title, note, onClick }: { href: string; aura: "sage" | "orchid"; icon: QalamName; title: string; note: string; onClick: () => void }) {
  return (
    <AuraCard aura={aura} href={href} onClick={onClick} radius={24} className="p-3">
      <Bead icon={icon} size={36} />
      <span className="mt-3 block truncate text-[15px] font-bold tracking-tight">{title}</span>
      <span className="block truncate text-[12px] opacity-75">{note}</span>
    </AuraCard>
  );
}

function Entry({ number, name, note, arabic, here, onClick }: { number: number; name: string; note: string; arabic: string; here: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-current={here || undefined} className={`row ${here ? "bg-[var(--track)]" : ""}`}>
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold tabular-nums ${
          here ? "bg-[var(--accent)] text-[var(--background)]" : "bg-[var(--track)]"
        }`}
      >
        {number}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{name}</span>
        <span className="block text-[12px] text-[var(--muted)]">{note}</span>
      </span>
      <span className="arabic shrink-0 text-[17px]">{arabic}</span>
    </button>
  );
}

function Heading({ icon, text }: { icon: QalamName; text: string }) {
  return (
    <h3 className="flex items-center gap-2 text-[14px] font-semibold">
      <Qalam name={icon} size={18} />
      {text}
    </h3>
  );
}

function Labelled({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-[13px]">
        <span className="text-[var(--muted)]">{label}</span>
        <span className="font-semibold tabular-nums">{value}</span>
      </div>
      {children}
    </div>
  );
}

/** Sizes run from 60 to 200 per cent. */
function Stepper({ label, what, value, step, onChange }: { label: string; what: string; value: number; step: number; onChange: (fn: (prev: number) => number) => void }) {
  return (
    <Labelled label={label} value={`${value}%`}>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="icon-btn bg-[var(--track)]"
          onClick={() => onChange((s) => Math.max(60, s - step))}
          aria-label={`Decrease ${what}`}
        >
          <span className="h-[2.5px] w-3.5 rounded-full bg-current" />
        </button>
        <span className="meter flex-1">
          <span className="bg-[var(--foreground)] opacity-55" style={{ width: `${((value - 60) / 140) * 100}%` }} />
        </span>
        <button
          type="button"
          className="icon-btn bg-[var(--track)]"
          onClick={() => onChange((s) => Math.min(200, s + step))}
          aria-label={`Increase ${what}`}
        >
          <Qalam name="add" size={19} />
        </button>
      </div>
    </Labelled>
  );
}
