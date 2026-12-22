"use client";

import { useState, useEffect, useCallback } from "react";
import { RECITERS, TOTAL_PAGES, MALAYALAM_EDITION } from "@/lib/types";
import {
  storeAudioBlob,
  getDownloadedSurahs,
  storePageData,
  storeAyahPageData,
  storeTranslationPageData,
  storeFontData,
  hasPageData,
  getStorageEstimate,
  clearAllOfflineData,
  SURAH_AYAH_COUNTS,
} from "@/lib/db";
import { getAudioUrl } from "@/lib/quran-api";
import { auraStyle } from "@/lib/aura";
import Qalam from "@/components/glass/Qalam";
import { IconButton, LitButton, Meter, Segments } from "@/components/glass/kit";

interface DownloadManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

type Tab = "audio" | "pages";

const SURAH_NAMES = [
  "Al-Fatihah", "Al-Baqarah", "Aal-E-Imran", "An-Nisa", "Al-Ma'idah",
  "Al-An'am", "Al-A'raf", "Al-Anfal", "At-Tawbah", "Yunus",
  "Hud", "Yusuf", "Ar-Ra'd", "Ibrahim", "Al-Hijr",
  "An-Nahl", "Al-Isra", "Al-Kahf", "Maryam", "Taha",
  "Al-Anbiya", "Al-Hajj", "Al-Mu'minun", "An-Nur", "Al-Furqan",
  "Ash-Shu'ara", "An-Naml", "Al-Qasas", "Al-Ankabut", "Ar-Rum",
  "Luqman", "As-Sajdah", "Al-Ahzab", "Saba", "Fatir",
  "Ya Sin", "As-Saffat", "Sad", "Az-Zumar", "Ghafir",
  "Fussilat", "Ash-Shuraa", "Az-Zukhruf", "Ad-Dukhan", "Al-Jathiyah",
  "Al-Ahqaf", "Muhammad", "Al-Fath", "Al-Hujurat", "Qaf",
  "Adh-Dhariyat", "At-Tur", "An-Najm", "Al-Qamar", "Ar-Rahman",
  "Al-Waqi'ah", "Al-Hadid", "Al-Mujadilah", "Al-Hashr", "Al-Mumtahanah",
  "As-Saf", "Al-Jumu'ah", "Al-Munafiqun", "At-Taghabun", "At-Talaq",
  "At-Tahrim", "Al-Mulk", "Al-Qalam", "Al-Haqqah", "Al-Ma'arij",
  "Nuh", "Al-Jinn", "Al-Muzzammil", "Al-Muddaththir", "Al-Qiyamah",
  "Al-Insan", "Al-Mursalat", "An-Naba", "An-Nazi'at", "Abasa",
  "At-Takwir", "Al-Infitar", "Al-Mutaffifin", "Al-Inshiqaq", "Al-Buruj",
  "At-Tariq", "Al-A'la", "Al-Ghashiyah", "Al-Fajr", "Al-Balad",
  "Ash-Shams", "Al-Layl", "Ad-Duhaa", "Ash-Sharh", "At-Tin",
  "Al-Alaq", "Al-Qadr", "Al-Bayyinah", "Az-Zalzalah", "Al-Adiyat",
  "Al-Qari'ah", "At-Takathur", "Al-Asr", "Al-Humazah", "Al-Fil",
  "Quraysh", "Al-Ma'un", "Al-Kawthar", "Al-Kafirun", "An-Nasr",
  "Al-Masad", "Al-Ikhlas", "Al-Falaq", "An-Nas",
];

function proxyAudioUrl(url: string): string {
  return `/api/audio?url=${encodeURIComponent(url)}`;
}

const globalAyahOffset = (() => {
  const offsets = new Array(115);
  offsets[0] = 0;
  for (let i = 1; i <= 114; i++) {
    offsets[i] = offsets[i - 1] + SURAH_AYAH_COUNTS[i - 1];
  }
  return offsets;
})();

function getGlobalAyahNumber(surah: number, ayahInSurah: number): number {
  return globalAyahOffset[surah - 1] + ayahInSurah;
}

export default function DownloadManager({ isOpen, onClose }: DownloadManagerProps) {
  const [tab, setTab] = useState<Tab>("audio");
  const [selectedReciter, setSelectedReciter] = useState(RECITERS[0].id);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, label: "" });
  const [audioStatus, setAudioStatus] = useState<Map<number, boolean>>(new Map());
  const [pageStatus, setPageStatus] = useState<Map<number, boolean>>(new Map());
  const [storageInfo, setStorageInfo] = useState({ used: 0, quota: 0 });

  const refreshStorage = useCallback(async () => {
    const est = await getStorageEstimate();
    setStorageInfo(est);
  }, []);

  const refreshAudioStatus = useCallback(async () => {
    const map = await getDownloadedSurahs(selectedReciter, SURAH_AYAH_COUNTS);
    setAudioStatus(map);
  }, [selectedReciter]);

  const refreshPageStatus = useCallback(async () => {
    const map = new Map<number, boolean>();
    for (let p = 1; p <= TOTAL_PAGES; p++) {
      map.set(p, await hasPageData(p));
    }
    setPageStatus(map);
  }, []);

  useEffect(() => {
    if (isOpen) {
      refreshStorage();
      refreshAudioStatus();
      refreshPageStatus();
    }
  }, [isOpen, refreshAudioStatus, refreshPageStatus, refreshStorage]);

  useEffect(() => {
    if (isOpen) {
      refreshAudioStatus();
    }
  }, [selectedReciter, isOpen, refreshAudioStatus]);

  const downloadSurah = useCallback(async (surahNum: number) => {
    const reciter = RECITERS.find((r) => r.id === selectedReciter);
    if (!reciter) return;
    const ayahCount = SURAH_AYAH_COUNTS[surahNum - 1];
    setDownloading(true);
    setProgress({ current: 0, total: ayahCount, label: SURAH_NAMES[surahNum - 1] });
    let failed = 0;
    for (let a = 1; a <= ayahCount; a++) {
      try {
        const globalAyah = getGlobalAyahNumber(surahNum, a);
        const url = getAudioUrl(reciter, surahNum, a, globalAyah);
        const res = await fetch(proxyAudioUrl(url));
        if (res.ok) {
          const blob = await res.blob();
          await storeAudioBlob(selectedReciter, surahNum, a, blob);
        } else {
          failed++;
        }
      } catch {
        failed++;
      }
      setProgress({ current: a, total: ayahCount, label: SURAH_NAMES[surahNum - 1] });
    }
    setDownloading(false);
    setAudioStatus((prev) => {
      const next = new Map(prev);
      next.set(surahNum, failed < ayahCount);
      return next;
    });
    if (failed > 0) {
      console.warn(`Surah ${surahNum}: ${failed}/${ayahCount} ayahs failed to download`);
    }
    await refreshStorage();
  }, [selectedReciter, refreshStorage]);

  const downloadAllAudio = useCallback(async () => {
    const reciter = RECITERS.find((r) => r.id === selectedReciter);
    if (!reciter) return;
    setDownloading(true);
    let ayahIdx = 0;
    const totalAyahs = SURAH_AYAH_COUNTS.reduce((a, b) => a + b, 0);
    for (let s = 1; s <= 114; s++) {
      const ayahCount = SURAH_AYAH_COUNTS[s - 1];
      let failed = 0;
      for (let a = 1; a <= ayahCount; a++) {
        ayahIdx++;
        try {
          const globalAyah = getGlobalAyahNumber(s, a);
          const url = getAudioUrl(reciter, s, a, globalAyah);
          const res = await fetch(proxyAudioUrl(url));
          if (res.ok) {
            const blob = await res.blob();
            await storeAudioBlob(selectedReciter, s, a, blob);
          } else {
            failed++;
          }
        } catch {
          failed++;
        }
        setProgress({ current: ayahIdx, total: totalAyahs, label: SURAH_NAMES[s - 1] });
      }
      setAudioStatus((prev) => {
        const next = new Map(prev);
        next.set(s, failed < ayahCount);
        return next;
      });
    }
    setDownloading(false);
    await refreshStorage();
  }, [selectedReciter, refreshStorage]);

  const downloadAllPages = useCallback(async () => {
    const CDN_URL = "https://cdn.jsdelivr.net/gh/MohamadHajjRabee/quran-qcf4@main";
    setProgress({ current: 0, total: TOTAL_PAGES, label: "Downloading static data..." });
    await Promise.allSettled([
      fetch("/malayalam-wbw.json"),
      fetch("/verse-page-map.json"),
      fetch("/mushtabihat.json"),
      fetch("/quran-text.json"),
      fetch("/vocabulary.json"),
    ]);

    setProgress({ current: 0, total: TOTAL_PAGES, label: "Downloading pages..." });
    const fontsNeeded = new Set<string>();
    for (let p = 1; p <= TOTAL_PAGES; p++) {
      try {
        const padded = p.toString().padStart(3, "0");
        const [qcf4Res, ayahRes, transRes] = await Promise.allSettled([
          fetch(`/api/qcf4/${padded}`),
          fetch(`https://api.alquran.cloud/v1/page/${p}/quran-uthmani`),
          fetch(`https://api.alquran.cloud/v1/page/${p}/${MALAYALAM_EDITION}`),
        ]);
        if (qcf4Res.status === "fulfilled" && qcf4Res.value.ok) {
          const data = await qcf4Res.value.json();
          await storePageData(p, data);
          if (data.font) fontsNeeded.add(data.font);
          for (const line of data.lines || []) {
            for (const word of line.words || []) {
              if (word.font) fontsNeeded.add(word.font);
            }
          }
        }
        if (ayahRes.status === "fulfilled" && ayahRes.value.ok) {
          const data = await ayahRes.value.json();
          await storeAyahPageData(p, { number: data.data.number, ayahs: data.data.ayahs });
        }
        if (transRes.status === "fulfilled" && transRes.value.ok) {
          const data = await transRes.value.json();
          const map: Record<string, string> = {};
          for (const ayah of data.data.ayahs) {
            map[`${ayah.surah.number}:${ayah.numberInSurah}`] = ayah.text;
          }
          await storeTranslationPageData(p, map);
        }
      } catch {
        /* skip */
      }
      setProgress({ current: p, total: TOTAL_PAGES, label: "Downloading pages..." });
      setPageStatus((prev) => {
        const next = new Map(prev);
        next.set(p, true);
        return next;
      });
    }

    const fontList = [...fontsNeeded];
    setProgress({ current: 0, total: fontList.length, label: "Downloading fonts..." });
    for (let i = 0; i < fontList.length; i++) {
      const fontName = fontList[i];
      const suffix = fontName === "QCF4_QBSML" ? "" : "_W";
      try {
        const resp = await fetch(`${CDN_URL}/fonts-woff2/${fontName}${suffix}.woff2`);
        if (resp.ok) {
          const buf = await resp.arrayBuffer();
          await storeFontData(fontName, buf);
        }
      } catch { /* skip */ }
      setProgress({ current: i + 1, total: fontList.length, label: "Downloading fonts..." });
    }

    setDownloading(false);
    await refreshStorage();
  }, [refreshStorage]);

  const handleClearAll = useCallback(async () => {
    if (!confirm("Delete all downloaded data?")) return;
    await clearAllOfflineData();
    await refreshAudioStatus();
    await refreshPageStatus();
    await refreshStorage();
  }, [refreshAudioStatus, refreshPageStatus, refreshStorage]);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  if (!isOpen) return null;

  const audioDownloadedCount = Array.from(audioStatus.values()).filter(Boolean).length;
  const pagesDownloadedCount = Array.from(pageStatus.values()).filter(Boolean).length;

  const share = progress.total > 0 ? progress.current / progress.total : 0;

  return (
    <div className="scrim" style={auraStyle("sky")} onClick={onClose}>
      <div role="dialog" aria-label="Downloads" className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="space-y-3 px-4 pt-1 pb-3">
          <div className="flex items-center gap-3 pl-2">
            <h2 className="title flex-1">Downloads</h2>
            <span className="text-[12px] text-[var(--muted)] tabular-nums">
              {formatBytes(storageInfo.used)} / {formatBytes(storageInfo.quota)}
            </span>
            <IconButton icon="close" size={19} label="Close" onClick={onClose} />
          </div>
          <Segments
            label="What to download"
            options={[
              { value: "audio", label: `Audio (${audioDownloadedCount}/114)` },
              { value: "pages", label: `Pages (${pagesDownloadedCount}/${TOTAL_PAGES})` },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === "audio" && (
            <div className="field">
              <Qalam name="headphones" size={19} />
              <select aria-label="Reciter" value={selectedReciter} onChange={(e) => setSelectedReciter(e.target.value)}>
                {RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
              <Qalam name="chevronDown" size={18} />
            </div>
          )}
          {downloading && (
            <div className="card !rounded-[22px] p-4" role="status">
              <div className="mb-2 flex justify-between text-[13px] tabular-nums">
                <span className="font-semibold">{progress.label}</span>
                <span className="text-[var(--muted)]">{progress.current}/{progress.total}</span>
              </div>
              <Meter parts={[{ share, colour: "linear-gradient(90deg, var(--mid), var(--glow))" }]} />
            </div>
          )}
          <div className="flex items-center gap-2">
            <LitButton
              icon="download"
              className="flex-1"
              onClick={tab === "audio" ? downloadAllAudio : downloadAllPages}
              disabled={downloading}
            >
              {downloading ? "Downloading..." : tab === "audio" ? "Download All Surahs" : `Download All Pages (${TOTAL_PAGES})`}
            </LitButton>
            <button type="button" onClick={handleClearAll} disabled={downloading} className="chip !min-h-12">
              <Qalam name="trash" size={17} nuqta="var(--rose)" />
              Clear
            </button>
          </div>
        </div>

        <div className="sheet-body">
          {tab === "audio" ? (
            <div className="card overflow-hidden">
              {Array.from({ length: 114 }, (_, i) => i + 1).map((s) => {
                const downloaded = audioStatus.get(s) ?? false;
                return (
                  <button
                    type="button"
                    key={s}
                    onClick={() => !downloading && !downloaded && downloadSurah(s)}
                    disabled={downloading || downloaded}
                    className="row"
                  >
                    <span className="w-7 text-[13px] text-[var(--muted)] tabular-nums">{s}</span>
                    <span className="flex-1">{SURAH_NAMES[s - 1]}</span>
                    {downloaded ? (
                      <Qalam name="check" size={20} className="text-[var(--accent)]" />
                    ) : (
                      <span className="text-[12px] text-[var(--muted)]">{SURAH_AYAH_COUNTS[s - 1]} ayahs</span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(38px,1fr))] gap-1">
              {Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1).map((p) => (
                <span
                  key={p}
                  title={`Page ${p}`}
                  className={`grid h-8 place-items-center rounded-[10px] text-[11px] tabular-nums ${
                    pageStatus.get(p) ? "bg-[var(--accent)] font-semibold text-[var(--background)]" : "bg-[var(--track)] text-[var(--muted)]"
                  }`}
                >
                  {p}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
