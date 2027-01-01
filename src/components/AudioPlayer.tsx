"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Reciter, AyahInfo, HighlightWord, AudioMode, RepeatMode, AyahClause } from "@/lib/types";
import { getAudioUrl } from "@/lib/quran-api";
import type { Spoken } from "@/lib/recordings";
import { AUDIO_MODES, modeName, shortMode } from "@/lib/spoken";
import type { Language } from "@/lib/languages";
import { fetchChapterSegments, findWordAtTime, findWordsAtTime } from "@/lib/audio-segments";
import { fetchMalayalamSegments, fetchMalayalamPageSegments, clearSegmentCache, SegmentResult, extractAyahClauses, sanitizeClauses } from "@/lib/ml-audio-segments";
import { fetchPageAlignments } from "@/lib/ar-ml-alignments";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import WaveSeek from "@/components/glass/WaveSeek";
import { IconButton, Spinner } from "@/components/glass/kit";
import { SURAHS } from "@/lib/surahs";
import { beforeWord, hush } from "@/lib/word-audio";

function getArabicClauseTimings(
  verseKey: string,
  wordIndices: number[],
  reciterSegments: import("@/lib/types").AyahSegments[],
  arabicAudioDurationSec: number,
  totalWordsInAyah: number
): { arStartMs: number; arEndMs: number } {
  if (wordIndices.length === 0) {
    return { arStartMs: 0, arEndMs: (arabicAudioDurationSec || 5) * 1000 };
  }

  const minWord = Math.min(...wordIndices);
  const maxWord = Math.max(...wordIndices);

  const ayahSegs = reciterSegments.find((s) => s.verseKey === verseKey);
  if (ayahSegs && ayahSegs.segments.length > 0) {
    const segMin = ayahSegs.segments.find(
      (s) => s.wordIndex === minWord || s.wordIndex === minWord + 1
    );
    const segMax = ayahSegs.segments
      .slice()
      .reverse()
      .find((s) => s.wordIndex === maxWord || s.wordIndex === maxWord + 1);

    if (segMin && segMax) {
      return {
        arStartMs: segMin.startMs,
        arEndMs: Math.max(segMax.endMs, segMin.startMs + 500),
      };
    }
  }

  // Fallback: Proportional calculation
  const totalW = Math.max(totalWordsInAyah, maxWord + 1, 1);
  const totalMs = (arabicAudioDurationSec > 0 ? arabicAudioDurationSec : 6) * 1000;
  const arStartMs = Math.round((minWord / totalW) * totalMs);
  const arEndMs = Math.round(((maxWord + 1) / totalW) * totalMs);

  return {
    arStartMs,
    arEndMs: Math.max(arEndMs, arStartMs + 500),
  };
}

let dbModule: typeof import("@/lib/db") | null = null;
async function getDb() {
  if (!dbModule) {
    try { dbModule = await import("@/lib/db"); } catch { return null; }
  }
  return dbModule;
}

async function getAudioSource(url: string, reciterId: string, surahNumber: number, ayahInSurah: number): Promise<string> {
  const db = await getDb();
  if (db) {
    const cached = await db.getAudioBlob(reciterId, surahNumber, ayahInSurah);
    if (cached) {
      return URL.createObjectURL(cached);
    }
  }
  return url;
}

interface AudioPlayerProps {
  ayahs: AyahInfo[];
  reciter: Reciter;
  onReciterChange: (reciter: Reciter) => void;
  onPageComplete?: () => void;
  onVerseChange?: (verseKey: string | null) => void;
  onWordHighlight?: (word: HighlightWord | null) => void;
  audioMode?: AudioMode;
  /** With `keep`, it was chosen for good, and not for one ayah. */
  onAudioModeChange?: (mode: AudioMode, keep?: boolean) => void;
  highlightVerseKey?: string | null;
  currentPage?: number;
  arabicPlaybackRate?: number;
  onArabicPlaybackRateChange?: (rate: number) => void;
  malayalamPlaybackRate?: number;
  onMalayalamPlaybackRateChange?: (rate: number) => void;
  playbackRate?: number;
  onPlaybackRateChange?: (rate: number) => void;
  repeatMode?: RepeatMode;
  onRepeatModeChange?: (mode: RepeatMode) => void;
  playRequest?: { verseKey: string; mode?: AudioMode; only?: boolean; timestamp: number } | null;
  /** The language of the meanings, and the recording of them in it, if there is one. */
  tongue: Language;
  spoken: Spoken | null;
}


const audioHandlers = new WeakMap<HTMLAudioElement, {
  handleEnded: () => void;
  handleError: () => void;
  handleTimeUpdate: () => void;
  handleLoadedMetadata: () => void;
  handlePlay: () => void;
}>();

const SPEEDS = [1, 1.25, 1.5, 2] as const;

export default function AudioPlayer({
  ayahs,
  reciter,
  onReciterChange,
  onPageComplete,
  onVerseChange,
  onWordHighlight,
  audioMode = "arabic",
  onAudioModeChange,
  highlightVerseKey,
  currentPage,
  arabicPlaybackRate: arabicPlaybackRateProp,
  onArabicPlaybackRateChange,
  malayalamPlaybackRate: malayalamPlaybackRateProp,
  onMalayalamPlaybackRateChange,
  playbackRate: playbackRateProp,
  onPlaybackRateChange,
  repeatMode: repeatModeProp,
  onRepeatModeChange,
  playRequest,
  tongue,
  spoken,
}: AudioPlayerProps) {
  // Only the Malayalam recording has been timed, word by word and part by part.
  const timed = tongue.code === "ml";
  const own = shortMode("meaning", tongue.code);
  const spokenRef = useRef(spoken);
  useEffect(() => { spokenRef.current = spoken; }, [spoken]);

  const [isPlaying, setIsPlaying] = useState(false);
  // An ayah is loaded. It stays so while it is paused, to go on from where it was.
  const [open, setOpen] = useState(false);
  if (isPlaying && !open) setOpen(true);
  const [currentAyahIndex, setCurrentAyahIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [playingMalayalam, setPlayingMalayalam] = useState(false);
  const [repeatModeInternal, setRepeatModeInternal] = useState<RepeatMode>("none");
  const [playLoop, setPlayLoop] = useState(0);
  const [arabicPlaybackRateInternal, setArabicPlaybackRateInternal] = useState(1);
  const [malayalamPlaybackRateInternal, setMalayalamPlaybackRateInternal] = useState(1);
  const [currentClauseIndex, setCurrentClauseIndex] = useState(0);
  const [totalClauses, setTotalClauses] = useState(1);
  const [clausePhase, setClausePhase] = useState<"ml" | "ar">("ml");
  const [segmentedMode, setSegmentedMode] = useState(true);

  // Independent playback rates for Arabic recitation and Malayalam translation
  const arabicPlaybackRate = arabicPlaybackRateProp ?? playbackRateProp ?? arabicPlaybackRateInternal;
  const malayalamPlaybackRate = malayalamPlaybackRateProp ?? playbackRateProp ?? malayalamPlaybackRateInternal;
  const repeatMode = repeatModeProp ?? repeatModeInternal;

  const arabicPlaybackRateRef = useRef(arabicPlaybackRate);
  const malayalamPlaybackRateRef = useRef(malayalamPlaybackRate);

  const setArabicPlaybackRate = useCallback((updater: number | ((prev: number) => number)) => {
    setArabicPlaybackRateInternal((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      arabicPlaybackRateRef.current = next;
      onArabicPlaybackRateChange?.(next);
      onPlaybackRateChange?.(next);
      return next;
    });
  }, [onArabicPlaybackRateChange, onPlaybackRateChange]);

  const setMalayalamPlaybackRate = useCallback((updater: number | ((prev: number) => number)) => {
    setMalayalamPlaybackRateInternal((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      malayalamPlaybackRateRef.current = next;
      onMalayalamPlaybackRateChange?.(next);
      return next;
    });
  }, [onMalayalamPlaybackRateChange]);

  const setRepeatMode = useCallback((updater: RepeatMode | ((prev: RepeatMode) => RepeatMode)) => {
    setRepeatModeInternal((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      onRepeatModeChange?.(next);
      return next;
    });
  }, [onRepeatModeChange]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mlAudioRef = useRef<HTMLAudioElement | null>(null);
  const arAudioRef = useRef<HTMLAudioElement | null>(null);
  const currentClauseIndexRef = useRef(0);
  const clausePhaseRef = useRef<"ml" | "ar">("ml");
  const clausesRef = useRef<AyahClause[]>([]);
  const segmentedModeRef = useRef(true);
  const targetArEndSecRef = useRef<number>(0);
  const transitionTimerRef = useRef<NodeJS.Timeout | null>(null);

  const onPageCompleteRef = useRef(onPageComplete);
  const onVerseChangeRef = useRef(onVerseChange);
  const onWordHighlightRef = useRef(onWordHighlight);
  const stoppedRef = useRef(false);
  const heldRef = useRef(false);
  /** What comes after the short silence between two parts. */
  const nextRef = useRef<(() => void) | null>(null);
  /** The ayah that is recited by itself, if it is. */
  const onlyRef = useRef<string | null>(null);
  const volumeRef = useRef(volume);
  const segmentsRef = useRef<Awaited<ReturnType<typeof fetchChapterSegments>>>([]);
  const mlSegmentsRef = useRef<import("@/lib/types").AyahSegments | null>(null);

  // Single status state for all ML segment feedback
  type MLStatus =
    | { state: "idle" }
    | { state: "loading" }
    | { state: "ready"; source?: "cache" | "gemini" }
    | { state: "error"; code?: "no_key" | "rate_limit" | "overloaded" | "auth" | "not_found" | "audio" | "error"; message?: string };
  const [mlStatus, setMlStatus] = useState<MLStatus>({ state: "idle" });
  const [alignStatus, setAlignStatus] = useState<MLStatus>({ state: "idle" });

  // Track which ayah the status is for so retry knows what to clear
  const mlAyahRef = useRef<{ surah: number; ayah: number } | null>(null);

  const rafRef = useRef<number>(0);
  const currentWordIndexRef = useRef<number | null>(null);
  const currentWordKeyRef = useRef<string | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const currentAyahIndexRef = useRef(currentAyahIndex);
  const ayahsRef = useRef(ayahs);
  const reciterRef = useRef(reciter);
  const audioModeRef = useRef(audioMode);
  const playingMalayalamRef = useRef(playingMalayalam);
  const repeatModeRef = useRef(repeatMode);
  const highlightVerseKeyRef = useRef(highlightVerseKey);

  useEffect(() => { volumeRef.current = volume; }, [volume]);
  useEffect(() => { arabicPlaybackRateRef.current = arabicPlaybackRate; }, [arabicPlaybackRate]);
  useEffect(() => { malayalamPlaybackRateRef.current = malayalamPlaybackRate; }, [malayalamPlaybackRate]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { currentAyahIndexRef.current = currentAyahIndex; }, [currentAyahIndex]);
  useEffect(() => { ayahsRef.current = ayahs; }, [ayahs]);
  useEffect(() => { reciterRef.current = reciter; }, [reciter]);
  useEffect(() => { audioModeRef.current = audioMode; }, [audioMode]);
  useEffect(() => { playingMalayalamRef.current = playingMalayalam; }, [playingMalayalam]);
  useEffect(() => { currentClauseIndexRef.current = currentClauseIndex; }, [currentClauseIndex]);
  useEffect(() => { clausePhaseRef.current = clausePhase; }, [clausePhase]);
  useEffect(() => { segmentedModeRef.current = segmentedMode; }, [segmentedMode]);
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode]);
  useEffect(() => { highlightVerseKeyRef.current = highlightVerseKey; }, [highlightVerseKey]);
  useEffect(() => { onPageCompleteRef.current = onPageComplete; }, [onPageComplete]);
  useEffect(() => { onVerseChangeRef.current = onVerseChange; }, [onVerseChange]);
  useEffect(() => { onWordHighlightRef.current = onWordHighlight; }, [onWordHighlight]);

  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    if (ayahs.length === 0) return;
    const ayah = ayahs[currentAyahIndex];
    if (ayah) {
      onVerseChangeRef.current?.(`${ayah.surah.number}:${ayah.numberInSurah}`);
    }
  }, [currentAyahIndex, ayahs, isPlaying]);

  useEffect(() => {
    const shouldFetchSegments = audioMode === "arabic" || audioMode === "both";
    if (!shouldFetchSegments || !reciter.quranComId || ayahs.length === 0) {
      segmentsRef.current = [];
      return;
    }

    let cancelled = false;
    const surahNumbers = new Set(ayahs.map((a) => a.surah.number));

    Promise.all(
      [...surahNumbers].map((sn) => fetchChapterSegments(reciter.quranComId!, sn))
    )
      .then((results) => {
        if (!cancelled) {
          segmentsRef.current = results.flat();
        }
      })
      .catch(() => {
        if (!cancelled) {
          segmentsRef.current = [];
        }
      });

    return () => { cancelled = true; };
  }, [reciter.quranComId, ayahs, audioMode]);

  // Pre-load Malayalam word segments for the full page in one shot
  useEffect(() => {
    if (!currentPage) return;
    const shouldFetch = timed && (audioMode === "meaning" || audioMode === "both");
    if (shouldFetch) {
      fetchMalayalamPageSegments(currentPage);
    }
  }, [currentPage, audioMode, timed]);


  // The meaning of the ayah after is fetched ahead, so that it does not keep the listener waiting.
  const ahead = ayahs[currentAyahIndex + 1];
  const aheadUrl = isPlaying && audioMode !== "arabic" && ahead ? spoken?.url(ahead.surah.number, ahead.numberInSurah) : undefined;
  useEffect(() => {
    if (!aheadUrl) return;
    const next = new Audio();
    next.preload = "auto";
    next.src = aheadUrl;
    return () => next.removeAttribute("src");
  }, [aheadUrl]);

  const trackWordFn = () => {
    const audio = audioRef.current;
    if (!audio || audio.paused) return;

    const ayah = ayahsRef.current[currentAyahIndexRef.current];
    if (!ayah) return;

    const mode = audioModeRef.current;
    const isMl = playingMalayalamRef.current || mode === "meaning";
    const verseKey = `${ayah.surah.number}:${ayah.numberInSurah}`;
    const currentTimeMs = audio.currentTime * 1000;

    let wordIndex: number | null = null;
    let wordIndices: number[] | undefined = undefined;

    if (isMl) {
      const clauses = clausesRef.current;
      const cIdx = currentClauseIndexRef.current;
      if (mode === "both" && segmentedModeRef.current && clauses.length > 0 && clauses[cIdx]) {
        const c = clauses[cIdx];
        if (c.wordIndices && c.wordIndices.length > 0) {
          wordIndex = c.wordIndices[0];
          wordIndices = c.wordIndices;
        }
      } else {
        // Use Malayalam-specific segments from Gemini/Supabase
        const mlSeg = mlSegmentsRef.current;
        if (mlSeg) {
          const words = findWordsAtTime([mlSeg], verseKey, currentTimeMs);
          if (words.length > 0) {
            wordIndex = words[0];
            wordIndices = words;
          }
        }
      }
    } else {
      // Arabic reciter segments
      const words = findWordsAtTime(segmentsRef.current, verseKey, currentTimeMs);
      if (words.length > 0) {
        wordIndex = words[0];
        wordIndices = words;
      } else if (!reciterRef.current.quranComId || segmentsRef.current.length === 0) {
        // Proportional word timing fallback for reciters without Quran.com segments
        const wordsCount = ayah.text ? ayah.text.trim().split(/\s+/).length : 0;
        if (wordsCount > 0 && audio.duration > 0) {
          const wordDurMs = (audio.duration * 1000) / wordsCount;
          const idx = Math.min(wordsCount - 1, Math.max(0, Math.floor(currentTimeMs / wordDurMs)));
          wordIndex = idx;
          wordIndices = [idx];
        }
      }
    }

    const highlightKey = wordIndices && wordIndices.length > 0
      ? wordIndices.slice().sort((a, b) => a - b).join(",")
      : (wordIndex !== null ? String(wordIndex) : null);

    if (highlightKey !== currentWordKeyRef.current) {
      currentWordKeyRef.current = highlightKey;
      currentWordIndexRef.current = wordIndex;
      if (wordIndex !== null) {
        onWordHighlightRef.current?.({ verseKey, wordIndex, wordIndices, bundle: isMl });
      } else {
        // Clear highlight when between words
        onWordHighlightRef.current?.(null);
      }
    }

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(trackWordFn);
  };



  const cleanupAudio = useCallback((audio: HTMLAudioElement) => {
    audio.pause();
    const handlers = audioHandlers.get(audio);
    if (handlers) {
      audio.removeEventListener("ended", handlers.handleEnded);
      audio.removeEventListener("error", handlers.handleError);
      audio.removeEventListener("timeupdate", handlers.handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handlers.handleLoadedMetadata);
      audio.removeEventListener("play", handlers.handlePlay);
      audioHandlers.delete(audio);
    }
  }, []);

  /** Goes on after a silence, or if it is paused by then, when it is played again. */
  const later = useCallback((go: () => void, ms: number) => {
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    nextRef.current = go;
    if (heldRef.current) return;
    transitionTimerRef.current = setTimeout(() => {
      nextRef.current = null;
      go();
    }, ms);
  }, []);

  const advanceToNextAyah = useCallback(() => {
    if (stoppedRef.current) return;
    cancelAnimationFrame(rafRef.current);
    onWordHighlightRef.current?.(null);
    currentWordIndexRef.current = null;
    currentWordKeyRef.current = null;

    const mode = audioModeRef.current;
    const repeat = repeatModeRef.current;
    const isLastAyah = currentAyahIndexRef.current >= ayahsRef.current.length - 1;

    if (repeat === "ayah") {
      setPlayingMalayalam(mode === "both");
      setPlayLoop((l) => l + 1);
      return;
    }

    if (onlyRef.current) {
      onlyRef.current = null;
      setIsPlaying(false);
      setOpen(false);
      setCurrentTime(0);
      setPlayingMalayalam(false);
      onVerseChangeRef.current?.(null);
      return;
    }

    if (isLastAyah) {
      if (repeat === "page") {
        setCurrentAyahIndex(0);
        setCurrentTime(0);
        setDuration(0);
        if (mode === "both") setPlayingMalayalam(true);
        onVerseChangeRef.current?.(null);
        return;
      }
      setIsPlaying(false);
      setOpen(false);
      setCurrentAyahIndex(0);
      setCurrentTime(0);
      setDuration(0);
      setPlayingMalayalam(false);
      onPageCompleteRef.current?.();
      onVerseChangeRef.current?.(null);
    } else {
      setCurrentAyahIndex((prev) => prev + 1);
      if (mode === "both") {
        setPlayingMalayalam(true);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        cleanupAudio(audioRef.current);
        audioRef.current = null;
      }
      if (mlAudioRef.current) {
        cleanupAudio(mlAudioRef.current);
        mlAudioRef.current = null;
      }
      if (arAudioRef.current) {
        cleanupAudio(arAudioRef.current);
        arAudioRef.current = null;
      }
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
      cancelAnimationFrame(rafRef.current);
    };
  }, [cleanupAudio]);

  useEffect(() => {
    if (!open || ayahs.length === 0) return;
    // Something else was chosen while it was paused, or the page was turned under an ayah that is recited alone.
    const here = ayahs[currentAyahIndex];
    const left = onlyRef.current && (!here || `${here.surah.number}:${here.numberInSurah}` !== onlyRef.current);
    if (!isPlayingRef.current || left) {
      onlyRef.current = null;
      setIsPlaying(false);
      setOpen(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }
    if (!here) return;
    heldRef.current = false;
    nextRef.current = null;

    if (audioRef.current) {
      cleanupAudio(audioRef.current);
      audioRef.current = null;
    }
    if (mlAudioRef.current) {
      cleanupAudio(mlAudioRef.current);
      mlAudioRef.current = null;
    }
    if (arAudioRef.current) {
      cleanupAudio(arAudioRef.current);
      arAudioRef.current = null;
    }
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    cancelAnimationFrame(rafRef.current);

    stoppedRef.current = false;
    const ayah = ayahs[currentAyahIndex];
    const verseKey = `${ayah.surah.number}:${ayah.numberInSurah}`;
    const mode = audioMode;

    if (mode === "both") {
      // ══════════════════════════════════════════════════════════════════════
      // DUAL AUDIO SEGMENTED PLAYBACK (ML CLAUSE -> AR CLAUSE -> NEXT CLAUSE)
      // ══════════════════════════════════════════════════════════════════════
      currentClauseIndexRef.current = 0;
      setCurrentClauseIndex(0);
      clausePhaseRef.current = "ml";
      setClausePhase("ml");
      setPlayingMalayalam(true);
      playingMalayalamRef.current = true;
      clausesRef.current = [];
      setTotalClauses(1);

      const mlAudio = new Audio();
      const arAudio = new Audio();
      mlAudio.volume = volumeRef.current;
      mlAudio.defaultPlaybackRate = malayalamPlaybackRateRef.current;
      mlAudio.playbackRate = malayalamPlaybackRateRef.current;

      arAudio.volume = volumeRef.current;
      arAudio.defaultPlaybackRate = arabicPlaybackRateRef.current;
      arAudio.playbackRate = arabicPlaybackRateRef.current;

      mlAudioRef.current = mlAudio;
      arAudioRef.current = arAudio;
      audioRef.current = mlAudio;

      let arObjectUrl: string | null = null;

      // 1. Setup Arab reciter audio preloading in background
      const arUrl = getAudioUrl(reciter, ayah.surah.number, ayah.numberInSurah, ayah.number);
      getAudioSource(arUrl, reciter.id, ayah.surah.number, ayah.numberInSurah).then((src) => {
        if (stoppedRef.current || arAudioRef.current !== arAudio) {
          if (src.startsWith("blob:")) URL.revokeObjectURL(src);
          return;
        }
        if (src.startsWith("blob:")) arObjectUrl = src;
        arAudio.src = src;
        arAudio.load();
      });

      // 2. Setup Malayalam audio
      const mlUrl = spoken?.url(ayah.surah.number, ayah.numberInSurah) ?? "";
      mlAudio.src = mlUrl;
      mlAudio.load();

      // Handlers to coordinate transitions between Malayalam translation and Arabic recitation
      function scheduleTransitionToAr(cIdx: number) {
        if (stoppedRef.current) return;
        mlAudio.pause();
        onWordHighlightRef.current?.(null);

        // Smooth pause (220ms) between Malayalam translation and Arabic recitation
        later(() => {
          if (stoppedRef.current) return;
          playArabicClause(cIdx);
        }, 220);
      }

      function playArabicClause(cIdx: number) {
        if (stoppedRef.current) return;
        currentClauseIndexRef.current = cIdx;
        setCurrentClauseIndex(cIdx);
        clausePhaseRef.current = "ar";
        setClausePhase("ar");
        playingMalayalamRef.current = false;
        setPlayingMalayalam(false);
        audioRef.current = arAudio;

        const clauses = clausesRef.current;
        const clause = clauses[cIdx];
        const isLastClause = clauses.length <= 1 || cIdx >= clauses.length - 1;

        let startSec = 0;
        let endSec = arAudio.duration || 999999;

        if (segmentedModeRef.current && clauses.length > 1 && clause) {
          const totalWords = ayah.text ? ayah.text.trim().split(/\s+/).length : 0;
          const timings = getArabicClauseTimings(
            verseKey,
            clause.wordIndices,
            segmentsRef.current,
            arAudio.duration,
            totalWords
          );
          startSec = timings.arStartMs / 1000;
          endSec = isLastClause && arAudio.duration > 0
            ? arAudio.duration
            : timings.arEndMs / 1000;
        }

        targetArEndSecRef.current = endSec;

        try {
          arAudio.currentTime = Math.max(0, startSec);
        } catch {}

        setDuration(arAudio.duration || endSec);
        setCurrentTime(startSec);

        arAudio.defaultPlaybackRate = arabicPlaybackRateRef.current;
        arAudio.playbackRate = arabicPlaybackRateRef.current;
        arAudio.play().then(() => {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = requestAnimationFrame(trackWordFn);
        }).catch(() => {});
      }

      function scheduleTransitionToNextClause(cIdx: number) {
        if (stoppedRef.current) return;
        arAudio.pause();
        onWordHighlightRef.current?.(null);

        const nextIdx = cIdx + 1;
        const clauses = clausesRef.current;

        if (nextIdx >= clauses.length) {
          // Completed all clauses for this ayah! Advance to next ayah!
          advanceToNextAyah();
          return;
        }

        // Smooth pause (250ms) before starting next Malayalam clause
        later(() => {
          if (stoppedRef.current) return;
          playMalayalamClause(nextIdx);
        }, 250);
      }

      function playMalayalamClause(cIdx: number) {
        if (stoppedRef.current) return;
        currentClauseIndexRef.current = cIdx;
        setCurrentClauseIndex(cIdx);
        clausePhaseRef.current = "ml";
        setClausePhase("ml");
        playingMalayalamRef.current = true;
        setPlayingMalayalam(true);
        audioRef.current = mlAudio;

        const clauses = clausesRef.current;
        const clause = clauses[cIdx];
        let startSec = 0;
        if (segmentedModeRef.current && clauses.length > 1 && clause) {
          if (cIdx > 0 && clauses[cIdx - 1]) {
            const minStartSec = (clauses[cIdx - 1].endMs || 0) / 1000;
            startSec = Math.max((clause.startMs || 0) / 1000, minStartSec);
          } else {
            startSec = (clause.startMs || 0) / 1000;
          }
        }

        try {
          mlAudio.currentTime = Math.max(0, startSec);
        } catch {}

        setDuration(mlAudio.duration || 0);
        setCurrentTime(startSec);

        // Immediately highlight the clause bundle on Mushaf
        trackWordFn();

        mlAudio.defaultPlaybackRate = malayalamPlaybackRateRef.current;
        mlAudio.playbackRate = malayalamPlaybackRateRef.current;
        mlAudio.play().then(() => {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = requestAnimationFrame(trackWordFn);
        }).catch(() => {});
      }

      // Wire ML audio event listeners
      const handleMlLoadedMetadata = () => {
        if (audioRef.current === mlAudio) {
          setDuration(mlAudio.duration);
        }
        mlAudio.defaultPlaybackRate = malayalamPlaybackRateRef.current;
        mlAudio.playbackRate = malayalamPlaybackRateRef.current;
      };

      const handleMlTimeUpdate = () => {
        if (audioRef.current === mlAudio) {
          setCurrentTime(mlAudio.currentTime);
        }
        trackWordFn();

        if (stoppedRef.current) return;
        const clauses = clausesRef.current;
        const cIdx = currentClauseIndexRef.current;

        if (segmentedModeRef.current && clauses.length > 1 && cIdx < clauses.length) {
          const isLastClause = cIdx === clauses.length - 1;
          const targetEndSec = isLastClause
            ? (mlAudio.duration > 0 ? mlAudio.duration : clauses[cIdx].endMs / 1000)
            : (clauses[cIdx].endMs / 1000);

          if (mlAudio.currentTime >= targetEndSec - 0.08) {
            mlAudio.pause();
            scheduleTransitionToAr(cIdx);
          }
        }
      };

      const handleMlEnded = () => {
        if (stoppedRef.current) return;
        scheduleTransitionToAr(currentClauseIndexRef.current);
      };

      const handleMlError = () => {
        if (stoppedRef.current) return;
        // Fallback to playing Arabic if Malayalam audio fails
        scheduleTransitionToAr(0);
      };

      const handleMlPlay = () => {
        mlAudio.defaultPlaybackRate = malayalamPlaybackRateRef.current;
        mlAudio.playbackRate = malayalamPlaybackRateRef.current;
      };

      audioHandlers.set(mlAudio, {
        handleEnded: handleMlEnded,
        handleError: handleMlError,
        handleTimeUpdate: handleMlTimeUpdate,
        handleLoadedMetadata: handleMlLoadedMetadata,
        handlePlay: handleMlPlay,
      });

      mlAudio.addEventListener("ended", handleMlEnded);
      mlAudio.addEventListener("error", handleMlError);
      mlAudio.addEventListener("timeupdate", handleMlTimeUpdate);
      mlAudio.addEventListener("loadedmetadata", handleMlLoadedMetadata);
      mlAudio.addEventListener("play", handleMlPlay);

      // Wire AR audio event listeners
      const handleArLoadedMetadata = () => {
        if (audioRef.current === arAudio) {
          setDuration(arAudio.duration);
        }
        arAudio.defaultPlaybackRate = arabicPlaybackRateRef.current;
        arAudio.playbackRate = arabicPlaybackRateRef.current;
      };

      const handleArTimeUpdate = () => {
        if (audioRef.current === arAudio) {
          setCurrentTime(arAudio.currentTime);
        }
        trackWordFn();

        if (stoppedRef.current) return;
        const clauses = clausesRef.current;
        const cIdx = currentClauseIndexRef.current;

        if (segmentedModeRef.current && clauses.length > 1 && cIdx < clauses.length) {
          const isLastClause = cIdx === clauses.length - 1;
          const targetEndSec = targetArEndSecRef.current;

          if (!isLastClause && targetEndSec > 0 && arAudio.currentTime >= targetEndSec - 0.08) {
            arAudio.pause();
            scheduleTransitionToNextClause(cIdx);
          }
        }
      };

      const handleArEnded = () => {
        if (stoppedRef.current) return;
        const clauses = clausesRef.current;
        const cIdx = currentClauseIndexRef.current;
        const isLastClause = clauses.length <= 1 || cIdx >= clauses.length - 1;

        if (isLastClause) {
          advanceToNextAyah();
        } else {
          scheduleTransitionToNextClause(cIdx);
        }
      };

      const handleArError = () => {
        if (stoppedRef.current) return;
        advanceToNextAyah();
      };

      const handleArPlay = () => {
        arAudio.defaultPlaybackRate = arabicPlaybackRateRef.current;
        arAudio.playbackRate = arabicPlaybackRateRef.current;
      };

      audioHandlers.set(arAudio, {
        handleEnded: handleArEnded,
        handleError: handleArError,
        handleTimeUpdate: handleArTimeUpdate,
        handleLoadedMetadata: handleArLoadedMetadata,
        handlePlay: handleArPlay,
      });

      arAudio.addEventListener("ended", handleArEnded);
      arAudio.addEventListener("error", handleArError);
      arAudio.addEventListener("timeupdate", handleArTimeUpdate);
      arAudio.addEventListener("loadedmetadata", handleArLoadedMetadata);
      arAudio.addEventListener("play", handleArPlay);

      // Start fetching ML word segments & clauses
      mlSegmentsRef.current = null;
      mlAyahRef.current = { surah: ayah.surah.number, ayah: ayah.numberInSurah };
      setMlStatus({ state: timed ? "loading" : "idle" });

      if (timed) fetchMalayalamSegments(ayah.surah.number, ayah.numberInSurah, currentPage).then((result) => {
        if (stoppedRef.current) return;
        if (result.ok) {
          mlSegmentsRef.current = result.data;
          const extractedClauses = (result.data.clauses && result.data.clauses.length > 0)
            ? result.data.clauses
            : extractAyahClauses(verseKey, result.data.segments, ayah.text);
          const sanitized = sanitizeClauses(extractedClauses, (mlAudio.duration || 0) * 1000);
          clausesRef.current = sanitized;
          setTotalClauses(sanitized.length);
          setMlStatus({ state: "ready", source: result.source });
          trackWordFn();
        } else {
          setMlStatus({ state: "error", code: result.code, message: result.message });
        }
      });

      // Start playing Malayalam clause 0
      playMalayalamClause(0);

      return () => {
        stoppedRef.current = true;
        if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
        if (arObjectUrl) URL.revokeObjectURL(arObjectUrl);
        cleanupAudio(mlAudio);
        cleanupAudio(arAudio);
        cancelAnimationFrame(rafRef.current);
        if (mlAudioRef.current === mlAudio) mlAudioRef.current = null;
        if (arAudioRef.current === arAudio) arAudioRef.current = null;
        if (audioRef.current === mlAudio || audioRef.current === arAudio) {
          audioRef.current = null;
        }
      };
    }

    // ══════════════════════════════════════════════════════════════════════
    // SINGLE AUDIO PLAYBACK (ARABIC ONLY OR MALAYALAM ONLY)
    // ══════════════════════════════════════════════════════════════════════
    let url: string;
    if (mode === "meaning") {
      url = spoken?.url(ayah.surah.number, ayah.numberInSurah) ?? "";
    } else {
      url = getAudioUrl(reciter, ayah.surah.number, ayah.numberInSurah, ayah.number);
    }

    const isOfflineCheck = mode === "meaning";
    const audioSourcePromise = isOfflineCheck
      ? Promise.resolve(url)
      : getAudioSource(url, reciter.id, ayah.surah.number, ayah.numberInSurah);

    if (mode === "meaning") {
      mlSegmentsRef.current = null;
      mlAyahRef.current = { surah: ayah.surah.number, ayah: ayah.numberInSurah };
      setMlStatus({ state: timed ? "loading" : "idle" });
      if (timed) fetchMalayalamSegments(ayah.surah.number, ayah.numberInSurah, currentPage).then((result) => {
        if (stoppedRef.current) return;
        if (result.ok) {
          mlSegmentsRef.current = result.data;
          setMlStatus({ state: "ready", source: result.source });
          trackWordFn();
        } else {
          setMlStatus({ state: "error", code: result.code, message: result.message });
        }
      });
    } else {
      setMlStatus({ state: "idle" });
    }

    if (mode === "arabic" && currentPage) {
      setAlignStatus({ state: "loading" });
      fetchPageAlignments(currentPage, true)
        .then((res) => {
          if (stoppedRef.current) return;
          if (res && Object.keys(res).length > 0) {
            setAlignStatus({ state: "ready", source: "cache" });
          } else {
            setAlignStatus({ state: "idle" });
          }
        })
        .catch(() => {
          if (!stoppedRef.current) {
            setAlignStatus({ state: "idle" });
          }
        });
    } else {
      setAlignStatus({ state: "idle" });
    }

    let objectUrl: string | null = null;
    const initialRate = mode === "meaning" ? malayalamPlaybackRateRef.current : arabicPlaybackRateRef.current;
    const audio = new Audio();
    audio.volume = volumeRef.current;
    audio.defaultPlaybackRate = initialRate;
    audio.playbackRate = initialRate;
    audioRef.current = audio;

    const handleEnded = () => {
      advanceToNextAyah();
    };

    const handleError = () => {
      cancelAnimationFrame(rafRef.current);
      setIsPlaying(false);
      setOpen(false);
      if (mode === "meaning") setMlStatus({ state: "error", code: "audio", message: "This recording could not be loaded. Check your connection, then play it again." });
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      trackWordFn();
    };

    const handleLoadedMetadata = () => {
      const currentModeRate = audioModeRef.current === "meaning" ? malayalamPlaybackRateRef.current : arabicPlaybackRateRef.current;
      setDuration(audio.duration);
      audio.defaultPlaybackRate = currentModeRate;
      audio.playbackRate = currentModeRate;
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(trackWordFn);
    };

    const handlePlay = () => {
      const currentModeRate = audioModeRef.current === "meaning" ? malayalamPlaybackRateRef.current : arabicPlaybackRateRef.current;
      audio.defaultPlaybackRate = currentModeRate;
      audio.playbackRate = currentModeRate;
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(trackWordFn);
    };

    audioHandlers.set(audio, { handleEnded, handleError, handleTimeUpdate, handleLoadedMetadata, handlePlay });

    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("play", handlePlay);

    audioSourcePromise.then((src) => {
      if (stoppedRef.current || audioRef.current !== audio) {
        if (src.startsWith("blob:")) URL.revokeObjectURL(src);
        return;
      }
      const currentModeRate = audioModeRef.current === "meaning" ? malayalamPlaybackRateRef.current : arabicPlaybackRateRef.current;
      if (src.startsWith("blob:")) objectUrl = src;
      audio.src = src;
      audio.load();
      audio.defaultPlaybackRate = currentModeRate;
      audio.playbackRate = currentModeRate;
      if (heldRef.current) return;
      audio.play().then(() => {
        audio.defaultPlaybackRate = currentModeRate;
        audio.playbackRate = currentModeRate;
        cancelAnimationFrame(rafRef.current);
        rafRef.current = requestAnimationFrame(trackWordFn);
      }).catch((e: DOMException) => {
        // Paused before it began, it only waits.
        if (audioRef.current === audio && e.name !== "AbortError") {
          setIsPlaying(false);
          setOpen(false);
        }
      });
    });

    return () => {
      stoppedRef.current = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      cleanupAudio(audio);
      cancelAnimationFrame(rafRef.current);
      if (audioRef.current === audio) {
        audioRef.current = null;
      }
    };
  }, [open, currentAyahIndex, ayahs, reciter.id, audioMode, tongue.code, playLoop, segmentedMode, cleanupAudio, advanceToNextAyah, later]);

  // Pausing keeps the ayah where it is, and playing goes on from there.
  useEffect(() => {
    if (isPlaying) {
      hush();
      if (!heldRef.current) return;
      heldRef.current = false;
      if (nextRef.current) later(nextRef.current, 220);
      else audioRef.current?.play().catch(() => {});
      return;
    }
    if (!audioRef.current) return;
    heldRef.current = true;
    mlAudioRef.current?.pause();
    arAudioRef.current?.pause();
    audioRef.current.pause();
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    cancelAnimationFrame(rafRef.current);
  }, [isPlaying, later]);

  // A word that is said by itself is heard by itself.
  useEffect(() => beforeWord(() => setIsPlaying(false)), []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    if (arAudioRef.current) {
      arAudioRef.current.defaultPlaybackRate = arabicPlaybackRate;
      arAudioRef.current.playbackRate = arabicPlaybackRate;
    }
    if (audioRef.current && (audioMode === "arabic" || (audioMode === "both" && !playingMalayalam))) {
      audioRef.current.defaultPlaybackRate = arabicPlaybackRate;
      audioRef.current.playbackRate = arabicPlaybackRate;
    }
  }, [arabicPlaybackRate, audioMode, playingMalayalam]);

  useEffect(() => {
    if (mlAudioRef.current) {
      mlAudioRef.current.defaultPlaybackRate = malayalamPlaybackRate;
      mlAudioRef.current.playbackRate = malayalamPlaybackRate;
    }
    if (audioRef.current && (audioMode === "meaning" || (audioMode === "both" && playingMalayalam))) {
      audioRef.current.defaultPlaybackRate = malayalamPlaybackRate;
      audioRef.current.playbackRate = malayalamPlaybackRate;
    }
  }, [malayalamPlaybackRate, audioMode, playingMalayalam]);

  const prevPlayRequestRef = useRef<number | null>(null);
  useEffect(() => {
    if (!playRequest || playRequest.timestamp === prevPlayRequestRef.current) return;
    prevPlayRequestRef.current = playRequest.timestamp;

    const targetIdx = ayahs.findIndex(
      (a) => `${a.surah.number}:${a.numberInSurah}` === playRequest.verseKey
    );
    if (targetIdx !== -1) {
      // Pressed again, an ayah that is recited alone pauses, and goes on.
      if (playRequest.only && audioRef.current && onlyRef.current === playRequest.verseKey) {
        setIsPlaying((p) => !p);
        return;
      }
      onlyRef.current = playRequest.only ? playRequest.verseKey : null;
      if (playRequest.mode) {
        onAudioModeChange?.(playRequest.mode);
      }
      const targetMode = playRequest.mode ?? audioMode;
      if (targetMode === "meaning" || targetMode === "both") {
        setPlayingMalayalam(true);
      } else {
        setPlayingMalayalam(false);
      }
      setCurrentAyahIndex(targetIdx);
      setIsPlaying(true);
      setPlayLoop((l) => l + 1);
    }
  }, [playRequest, ayahs, audioMode, onAudioModeChange]);

  const togglePlay = useCallback(() => {
    const hk = highlightVerseKeyRef.current;
    if (!isPlayingRef.current && hk) {
      // Another ayah that was lit meanwhile is played from its beginning.
      const idx = ayahsRef.current.findIndex(
        (a) => `${a.surah.number}:${a.numberInSurah}` === hk
      );
      if (idx !== -1 && idx !== currentAyahIndexRef.current) {
        onlyRef.current = null;
        setCurrentAyahIndex(idx);
      }
    }
    setIsPlaying((prev) => !prev);
  }, []);

  const stop = useCallback(() => {
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    if (mlAudioRef.current) {
      cleanupAudio(mlAudioRef.current);
      mlAudioRef.current = null;
    }
    if (arAudioRef.current) {
      cleanupAudio(arAudioRef.current);
      arAudioRef.current = null;
    }
    if (audioRef.current) {
      cleanupAudio(audioRef.current);
      audioRef.current = null;
    }
    cancelAnimationFrame(rafRef.current);
    onlyRef.current = null;
    onVerseChangeRef.current?.(null);
    setIsPlaying(false);
    setOpen(false);
    setCurrentAyahIndex(0);
    setCurrentTime(0);
    setDuration(0);
    setPlayingMalayalam(false);
    setPlayLoop(0);
    currentClauseIndexRef.current = 0;
    setCurrentClauseIndex(0);
    setTotalClauses(1);
    currentWordIndexRef.current = null;
    currentWordKeyRef.current = null;
    onWordHighlightRef.current?.(null);
  }, [cleanupAudio]);

  const skipAyah = useCallback(
    (direction: 1 | -1) => {
      onlyRef.current = null;
      setPlayingMalayalam(audioModeRef.current === "both");
      setPlayLoop(0);
      currentClauseIndexRef.current = 0;
      setCurrentClauseIndex(0);
      setCurrentAyahIndex((prev) => {
        const next = prev + direction;
        if (next < 0 || next >= ayahsRef.current.length) return prev;
        return next;
      });
    },
    []
  );

  const handleModeNavigation = useCallback((direction: 1 | -1, asked: AudioMode) => {
    if (ayahsRef.current.length === 0) return;
    const mode = spokenRef.current ? asked : "arabic";
    if (audioModeRef.current !== mode) {
      onAudioModeChange?.(mode);
    }
    onlyRef.current = null;
    setPlayingMalayalam(mode === "both");
    setPlayLoop(0);
    setCurrentAyahIndex((prev) => {
      const next = prev + direction;
      if (next < 0 || next >= ayahsRef.current.length) return prev;
      return next;
    });
    setIsPlaying(true);
  }, [onAudioModeChange]);

  const handleSwitchMode = useCallback(() => {
    if (ayahsRef.current.length === 0 || !spokenRef.current) return;
    const current = audioModeRef.current;
    if (current === "arabic") {
      onAudioModeChange?.("meaning");
      setPlayingMalayalam(false);
    } else {
      onAudioModeChange?.("arabic");
      setPlayingMalayalam(false);
    }
    setPlayLoop(0);
    setIsPlaying(true);
  }, [onAudioModeChange]);

  const cycleArabicSpeed = useCallback(() => {
    const currentRate = arabicPlaybackRateRef.current;
    const idx = SPEEDS.indexOf(currentRate as (typeof SPEEDS)[number]);
    const nextRate = SPEEDS[(idx + 1) % SPEEDS.length];
    setArabicPlaybackRate(nextRate);
  }, [setArabicPlaybackRate]);

  const cycleMalayalamSpeed = useCallback(() => {
    const currentRate = malayalamPlaybackRateRef.current;
    const idx = SPEEDS.indexOf(currentRate as (typeof SPEEDS)[number]);
    const nextRate = SPEEDS[(idx + 1) % SPEEDS.length];
    setMalayalamPlaybackRate(nextRate);
  }, [setMalayalamPlaybackRate]);

  const cycleActiveSpeed = useCallback(() => {
    if (audioModeRef.current === "arabic") {
      cycleArabicSpeed();
    } else if (audioModeRef.current === "meaning") {
      cycleMalayalamSpeed();
    } else {
      // dual mode ("both")
      if (clausePhaseRef.current === "ar" || (!playingMalayalamRef.current && isPlayingRef.current)) {
        cycleArabicSpeed();
      } else {
        cycleMalayalamSpeed();
      }
    }
  }, [cycleArabicSpeed, cycleMalayalamSpeed]);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((r) => r === "none" ? "ayah" : r === "ayah" ? "page" : "none");
  }, [setRepeatMode]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      // Such as reloading or printing the page.
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        handleModeNavigation(-1, "meaning");
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        handleModeNavigation(1, "meaning");
        return;
      }

      switch (e.key.toLowerCase()) {
        case "w":
          e.preventDefault();
          handleModeNavigation(-1, "arabic");
          break;
        case "s":
          e.preventDefault();
          handleModeNavigation(1, "arabic");
          break;
        case "e":
          e.preventDefault();
          handleSwitchMode();
          break;
        case "r":
          e.preventDefault();
          cycleRepeatMode();
          break;
        case "p":
          e.preventDefault();
          if (e.shiftKey && audioModeRef.current === "both") {
            if (clausePhaseRef.current === "ar" || (!playingMalayalamRef.current && isPlayingRef.current)) {
              cycleMalayalamSpeed();
            } else {
              cycleArabicSpeed();
            }
          } else {
            cycleActiveSpeed();
          }
          break;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleModeNavigation, handleSwitchMode, togglePlay, cycleRepeatMode, cycleActiveSpeed, cycleArabicSpeed, cycleMalayalamSpeed]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
    setCurrentTime(time);
  };

  const formatTime = (t: number) => {
    if (!isFinite(t)) return "0:00";
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div className="audio-player glass">
      {ayahs[currentAyahIndex] && (
        <p className="dock-now">
          <b>{SURAHS[ayahs[currentAyahIndex].surah.number - 1].name} {ayahs[currentAyahIndex].surah.number}:{ayahs[currentAyahIndex].numberInSurah}</b>
          <span>{spoken && (audioMode === "meaning" || playingMalayalam) ? spoken.reader : reciter.name}</span>
        </p>
      )}
      <div className="dock-seek">
        <time>{formatTime(currentTime)}</time>
        <WaveSeek label="Seek" step={0.01} value={currentTime} max={duration || 0} playing={isPlaying} audio={() => audioRef.current} onChange={handleSeek} />
        <time>{formatTime(duration)}</time>
      </div>

      <div className="dock-transport">
        <IconButton icon="previous" label="Previous ayah" onClick={() => skipAyah(-1)} disabled={currentAyahIndex === 0} />
        <button type="button" onClick={togglePlay} className="play-btn springy" aria-label={isPlaying ? "Pause" : "Play"}>
          <Qalam name={isPlaying ? "pause" : "play"} size={24} nuqta="var(--glow)" />
        </button>
        <IconButton icon="next" label="Next ayah" onClick={() => skipAyah(1)} disabled={currentAyahIndex >= ayahs.length - 1} />
        <IconButton icon="stop" size={19} label="Stop" onClick={stop} />
      </div>

      <div className="dock-options">
        {/* Whether the words are timed, so that they light up as they are recited */}
        {audioMode === "arabic" && (
          <Timing
            busy={alignStatus.state === "loading"}
            ready={alignStatus.state === "ready"}
            title={alignStatus.state === "loading" ? "Aligning translation for Arabic playback…" : "Translation alignments ready"}
          />
        )}
        {audioMode !== "arabic" && (
          <Timing
            busy={mlStatus.state === "loading"}
            ready={mlStatus.state === "ready"}
            title={
              mlStatus.state === "loading"
                ? "Analysing audio for word timing…"
                : mlStatus.state === "ready" && mlStatus.source === "gemini"
                  ? "Word timing generated by Gemini ✨"
                  : "Word timing loaded from cache"
            }
          />
        )}

        {spoken && <button
          type="button"
          onClick={() => {
            const idx = AUDIO_MODES.indexOf(audioMode);
            const next = AUDIO_MODES[(idx + 1) % AUDIO_MODES.length];
            onAudioModeChange?.(next, true);
            setPlayLoop(0);
            setPlayingMalayalam(next === "both");
            currentClauseIndexRef.current = 0;
            setCurrentClauseIndex(0);
            if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
            if (mlAudioRef.current) {
              cleanupAudio(mlAudioRef.current);
              mlAudioRef.current = null;
            }
            if (arAudioRef.current) {
              cleanupAudio(arAudioRef.current);
              arAudioRef.current = null;
            }
            if (audioRef.current) {
              cleanupAudio(audioRef.current);
              audioRef.current = null;
            }
            cancelAnimationFrame(rafRef.current);
            currentWordIndexRef.current = null;
            currentWordKeyRef.current = null;
            onWordHighlightRef.current?.(null);
            if (isPlaying) {
              setCurrentTime(0);
              setDuration(0);
            }
          }}
          className="chip"
          aria-label="Audio mode"
          title={`Audio: ${modeName(audioMode, tongue.english)}`}
        >
          {shortMode(audioMode, tongue.code)}
        </button>}

        {/* ── Segmented Mode toggle for Both (Ml+Ar) mode ── */}
        {timed && audioMode === "both" && (
          <button
            type="button"
            onClick={() => setSegmentedMode((prev) => !prev)}
            aria-pressed={segmentedMode}
            className="chip"
            title={
              segmentedMode
                ? `Segmented Mode Active: Ayah is split into ${totalClauses > 1 ? `${totalClauses} meaning parts` : "meaning parts"} (Malayalam then Arabic for each part). Click to switch to Full Ayah mode.`
                : "Full Ayah Mode Active: Full Malayalam followed by full Arabic. Click to switch to Segmented mode."
            }
            aria-label="Toggle segmented audio playback"
          >
            {!segmentedMode ? "Full" : totalClauses > 1 ? (
              <span>
                <span className="max-md:hidden">Part </span>
                {currentClauseIndex + 1}/{totalClauses}
              </span>
            ) : "Clauses"}
          </button>
        )}

        <IconButton
          icon={repeatMode === "ayah" ? "repeatOne" : "repeat"}
          label={`Repeat: ${repeatMode === "none" ? "off" : repeatMode}`}
          className={repeatMode === "none" ? "" : "on"}
          onClick={cycleRepeatMode}
        />

        <span className="flex gap-1 max-md:flex-col max-md:gap-0.5">
          {audioMode !== "meaning" && (
            <button
              type="button"
              onClick={cycleArabicSpeed}
              className={`chip ${audioMode === "both" ? "max-md:!min-h-[22px]" : ""} ${
                audioMode === "both" && clausePhase === "ar" && isPlaying ? "speaks-ar" : ""
              }`}
              title={`Arabic voice speed: ${arabicPlaybackRate}x (Click to cycle, or press P${audioMode === "both" ? " while Arabic is active" : ""})`}
              aria-label={`Arabic speed: ${arabicPlaybackRate}x`}
            >
              Ar {arabicPlaybackRate}x
            </button>
          )}
          {audioMode !== "arabic" && (
            <button
              type="button"
              onClick={cycleMalayalamSpeed}
              className={`chip ${audioMode === "both" ? "max-md:!min-h-[22px]" : ""} ${
                audioMode === "both" && clausePhase === "ml" && isPlaying ? "speaks-ml" : ""
              }`}
              title={`${tongue.english} translation speed: ${malayalamPlaybackRate}x (Click to cycle, or press P${audioMode === "both" ? ` while ${tongue.english} is active` : ""})`}
              aria-label={`${tongue.english} speed: ${malayalamPlaybackRate}x`}
            >
              {own} {malayalamPlaybackRate}x
            </button>
          )}
        </span>
      </div>

      {/* Always visible when something goes wrong with the Malayalam */}
      {mlStatus.state === "error" && (audioMode === "meaning" || audioMode === "both") && (
        <div className="dock-notice" role="status">
          <Qalam name={ERROR_ICONS[mlStatus.code ?? ""] ?? "warn"} size={18} nuqta="var(--rose)" />
          <span className="flex-1">{mlStatus.message}</span>
          {timed && mlStatus.code !== "no_key" && mlStatus.code !== "audio" && (
            <button
              type="button"
              onClick={() => {
                const ayah = ayahsRef.current[currentAyahIndexRef.current];
                if (!ayah) return;
                clearSegmentCache(ayah.surah.number, ayah.numberInSurah, currentPage);
                setMlStatus({ state: "loading" });
                fetchMalayalamSegments(ayah.surah.number, ayah.numberInSurah, currentPage).then((result) => {
                  if (result.ok) {
                    mlSegmentsRef.current = result.data;
                    setMlStatus({ state: "ready", source: result.source });
                    trackWordFn();
                  } else {
                    setMlStatus({ state: "error", code: result.code, message: result.message });
                  }
                });
              }}
              className="chip"
            >
              Retry
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const ERROR_ICONS: Record<string, QalamName> = { rate_limit: "clock", no_key: "key", auth: "key" };

function Timing({ busy, ready, title }: { busy: boolean; ready: boolean; title: string }) {
  if (!busy && !ready) return null;
  return (
    <span className="flex w-3.5 shrink-0 justify-center" title={title}>
      {busy ? <span className="[&>.spinner]:h-3.5 [&>.spinner]:w-3.5 [&>.spinner]:border-2"><Spinner label={title} /></span> : <span className="pulse-dot" role="img" aria-label={title} />}
    </span>
  );
}
