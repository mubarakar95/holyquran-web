"use client";

import { SITE_NAME } from "@/lib/site";
import { usePathname } from "next/navigation";
import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import MushafPage from "@/components/MushafPage";
import AudioPlayer from "@/components/AudioPlayer";
import Sidebar from "@/components/Sidebar";
import { Reciter, RECITERS, TOTAL_PAGES, HighlightWord, AudioMode, RepeatMode } from "@/lib/types";
import { fetchPage } from "@/lib/quran-api";
import { preloadNeighborPages } from "@/lib/qcf4";
import { PageData as ApiPageData } from "@/lib/types";
import ErrorBoundary from "@/components/ErrorBoundary";
import QuranPage from "@/components/QuranPage";
import SwipeWBWView from "@/components/SwipeWBWView";
import PageFlipBook from "@/components/PageFlipBook";
import GeminiToast from "@/components/GeminiToast";
import ShortcutLegend from "@/components/ShortcutLegend";
import Problem from "@/components/glass/Problem";
import Qalam from "@/components/glass/Qalam";
import Sky from "@/components/glass/Sky";
import DotNumber from "@/components/glass/DotNumber";
import Book from "@/components/mushaf/Book";
import Meaning from "@/components/mushaf/Meaning";
import Tools from "@/components/mushaf/Tools";
import { usePlayer } from "@/components/site/Player";
import { ReciteBar } from "@/components/site/ReciteBar";
import { pageOfAyah } from "@/lib/pages";
import { closeTake, isOpen, nameOf, offerTake, stopTake, useTake } from "@/lib/take";
import { auraOfSurah, auraStyle, type Theme } from "@/lib/aura";
import { moves } from "@/lib/light";
import { connect, openingAt, pageIn, setWhole, showOpening, useOpening, useWhole } from "@/lib/mushaf";
import { markRead } from "@/lib/record";
import { SURAHS } from "@/lib/surahs";
import { THEMES } from "@/lib/theme";
import { setVoices, useVoices } from "@/lib/spoken";
import { isChosen, pageOf } from "@/lib/tongue";
import { sayWords, useSaid } from "@/lib/word-audio";

const THEME_NAMES: Record<Theme, string> = { light: "Light", creme: "Parchment", dark: "Dark" };

/** The mushaf, at the page in the address or else where it was left. */
export default function Reader() {
  const path = usePathname();
  const [currentPage, setCurrentPage] = useState(() => pageIn(path) ?? 1);
  const [pageData, setPageData] = useState<ApiPageData | null>(null);
  const [pageDataRight, setPageDataRight] = useState<ApiPageData | null>(null);
  const [, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [simpleMode, setSimpleMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<"navigate" | "settings">("navigate");
  const [reciter, setReciter] = useState<Reciter>(RECITERS[0]);
  // Unknown until the saved one is read, so that nothing is written over it.
  const [savedTheme, setTheme] = useState<Theme | null>(null);
  const theme = savedTheme ?? "light";
  const [retryCount, setRetryCount] = useState(0);
  const [highlightVerseKey, setHighlightVerseKey] = useState<string | null>(null);
  const [highlightWord, setHighlightWord] = useState<HighlightWord | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [showWordByWord, setShowWordByWord] = useState(false);
  const { tongue, spoken, mode: voices } = useVoices();
  const [translations, setTranslations] = useState<Record<string, Map<string, string>>>({});
  const translationMap = translations[`${tongue.code} ${currentPage}`] ?? null;
  // One ayah can be asked for in another voice than the one that was chosen, until that is changed.
  const [asked, setAsked] = useState<{ mode: AudioMode; over: AudioMode } | null>(null);
  const audioMode = spoken && asked?.over === voices ? asked.mode : voices;
  const setAudioMode = useCallback((mode: AudioMode, keep?: boolean) => {
    setAsked(keep ? null : { mode, over: voices });
    if (keep) setVoices(mode);
  }, [voices]);
  // The server knows neither the screen nor what was saved: both are read once the page is up.
  const [twoPageMode, setTwoPageMode] = useState(false);
  const [isMobileScreen, setIsMobileScreen] = useState(false);
  const [mlFontSize, setMlFontSize] = useState(100);
  const [arFontSize, setArFontSize] = useState(100);
  const [showSwipeWBW, setShowSwipeWBW] = useState(false);
  const [currentAyahIndex, setCurrentAyahIndex] = useState(0);
  const [audioVisible, setAudioVisible] = useState(true);
  const [lineHeight, setLineHeight] = useState(100);
  const [playerArabicPlaybackRate, setPlayerArabicPlaybackRate] = useState(1);
  const [playerMalayalamPlaybackRate, setPlayerMalayalamPlaybackRate] = useState(1);
  const [playerRepeatMode, setPlayerRepeatMode] = useState<RepeatMode>("none");
  const [playMalayalamRequest, setPlayMalayalamRequest] = useState<{ verseKey: string; mode?: AudioMode; only?: boolean; timestamp: number } | null>(null);
  const [activeAyahSheetKey, setActiveAyahSheetKey] = useState<string | null>(null);
  const [hoverDelay, setHoverDelay] = useState(80);
  const [hoverFontSize, setHoverFontSize] = useState(18);

  const handleArabicPlaybackRateChange = useCallback((rate: number) => {
    setPlayerArabicPlaybackRate(rate);
    try { localStorage.setItem("quran-playback-rate-arabic", rate.toString()); } catch {}
  }, []);

  const handleMalayalamPlaybackRateChange = useCallback((rate: number) => {
    setPlayerMalayalamPlaybackRate(rate);
    try { localStorage.setItem("quran-playback-rate-malayalam", rate.toString()); } catch {}
  }, []);

  const handleRepeatModeChange = useCallback((mode: RepeatMode) => {
    setPlayerRepeatMode(mode);
    try { localStorage.setItem("quran-repeat-mode", mode); } catch {}
  }, []);

  const handleHoverDelayChange = useCallback((delay: number) => {
    setHoverDelay(delay);
    try {
      localStorage.setItem("quran-hover-delay", delay.toString());
    } catch {}
  }, []);

  const handleHoverFontSizeChange = useCallback((size: number) => {
    setHoverFontSize(size);
    try {
      localStorage.setItem("quran-hover-size", size.toString());
    } catch {}
  }, []);

  // Two-page spread is strictly disabled on mobile devices / screens (< 768px)
  const effectiveTwoPageMode = twoPageMode && !isMobileScreen;

  const handleOpenAyahSheet = useCallback((verseKey: string) => {
    setActiveAyahSheetKey(verseKey);
  }, []);

  const handlePlayAyah = useCallback((verseKey: string, mode: AudioMode) => {
    setAudioMode(mode);
    setPlayMalayalamRequest({ verseKey, mode, timestamp: Date.now() });
    setActiveAyahSheetKey(verseKey);
  }, [setAudioMode]);

  useEffect(() => {
    const checkMobile = () => {
      const isMobile = window.innerWidth < 768 || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      setIsMobileScreen(isMobile);
      if (!isMobile) {
        try {
          const saved = localStorage.getItem("quran-two-page-mode");
          if (saved === null) {
            setTwoPageMode(true);
          }
        } catch {}
      }
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    try {
      const urlPage = pageIn(window.location.pathname);
      const savedPage = parseInt(localStorage.getItem("quran-page") || "1");
      const targetPage = urlPage ?? savedPage;
      if (targetPage >= 1 && targetPage <= TOTAL_PAGES) setCurrentPage(targetPage);
      // Light theme is the default enabled
      setTheme(THEMES.find((t) => t === localStorage.getItem("quran-theme")) ?? "light");
      const savedTranslation = localStorage.getItem("quran-show-translation");
      if (savedTranslation === "true") setShowTranslation(true);
      const savedWordByWord = localStorage.getItem("quran-show-word-by-word");
      if (savedWordByWord === "true") setShowWordByWord(true);
      const savedSwipeWBW = localStorage.getItem("quran-show-swipe-wbw");
      if (savedSwipeWBW === "true") setShowSwipeWBW(true);

      const isDesktop = !/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) && window.innerWidth >= 768;
      const savedTwoPage = localStorage.getItem("quran-two-page-mode");
      const shouldEnableTwoPage = savedTwoPage !== null ? savedTwoPage === "true" : isDesktop;
      if (shouldEnableTwoPage) {
        setTwoPageMode(true);
        if (targetPage % 2 === 0 && isDesktop) {
          setCurrentPage(Math.max(1, targetPage - 1));
        }
      } else {
        setTwoPageMode(false);
      }
      const savedMlSize = parseInt(localStorage.getItem("quran-ml-font-size") || "100");
      if (savedMlSize >= 60 && savedMlSize <= 200) setMlFontSize(savedMlSize);
      const savedArSize = parseInt(localStorage.getItem("quran-ar-font-size") || "100");
      if (savedArSize >= 60 && savedArSize <= 200) setArFontSize(savedArSize);
      const savedLineHeight = parseInt(localStorage.getItem("quran-line-height") || "100");
      if (savedLineHeight >= 60 && savedLineHeight <= 200) setLineHeight(savedLineHeight);
      const savedReciterId = localStorage.getItem("quran-reciter");
      if (savedReciterId) {
        const found = RECITERS.find((r) => r.id === savedReciterId);
        if (found) setReciter(found);
      }
      const savedArabicRate = parseFloat(localStorage.getItem("quran-playback-rate-arabic") || localStorage.getItem("quran-playback-rate") || "1");
      if ([1, 1.25, 1.5, 2].includes(savedArabicRate)) setPlayerArabicPlaybackRate(savedArabicRate);
      const savedMalayalamRate = parseFloat(localStorage.getItem("quran-playback-rate-malayalam") || localStorage.getItem("quran-playback-rate") || "1");
      if ([1, 1.25, 1.5, 2].includes(savedMalayalamRate)) setPlayerMalayalamPlaybackRate(savedMalayalamRate);
      const savedRepeatMode = localStorage.getItem("quran-repeat-mode") as RepeatMode | null;
      if (savedRepeatMode && ["none", "ayah", "page"].includes(savedRepeatMode)) setPlayerRepeatMode(savedRepeatMode);
      const savedHoverDelay = localStorage.getItem("quran-hover-delay");
      if (savedHoverDelay !== null) {
        const parsed = parseInt(savedHoverDelay, 10);
        if (!isNaN(parsed) && [0, 80, 200].includes(parsed)) setHoverDelay(parsed);
      }
      const savedHoverSize = localStorage.getItem("quran-hover-size");
      if (savedHoverSize !== null) {
        const parsed = parseInt(savedHoverSize, 10);
        if (!isNaN(parsed) && [14, 18, 22].includes(parsed)) setHoverFontSize(parsed);
      }
    } catch {
      /* localStorage unavailable (e.g. Safari private) */
    }
  }, []);

  // The address follows the pages once they have come to rest, and may name either one of two that are open.
  useEffect(() => {
    const rest = setTimeout(() => {
      try { localStorage.setItem("quran-page", currentPage.toString()); } catch {}
      const named = pageIn(window.location.pathname);
      if (named === currentPage || (effectiveTwoPageMode && named === currentPage + 1)) return;
      window.history.replaceState(null, "", `/page/${currentPage}`);
      document.title = `Page ${currentPage} of the mushaf | ${SITE_NAME}`;
    }, 150);
    return () => clearTimeout(rest);
  }, [currentPage, effectiveTwoPageMode]);

  useEffect(() => {
    preloadNeighborPages(currentPage);
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchPage(currentPage);
        if (!cancelled) {
          setPageData(data);
          setLoading(false);
          if (simpleMode) {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        }
      } catch (e) {
        if (!cancelled) {
          const isOffline = typeof navigator !== "undefined" && !navigator.onLine;
          setError(isOffline
            ? "Offline — this page hasn't been downloaded yet. Open Menu → Settings → Downloads to download pages for offline use."
            : "This page could not be loaded. Check your connection and try again.");
          setPageData(null);
          setLoading(false);
        }
      }

      if (effectiveTwoPageMode && currentPage + 1 <= TOTAL_PAGES) {
        fetchPage(currentPage + 1)
          .then((rightData) => {
            if (!cancelled) setPageDataRight(rightData);
          })
          .catch(() => {
            if (!cancelled) setPageDataRight(null);
          });
      } else {
        setPageDataRight(null);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [currentPage, retryCount, effectiveTwoPageMode]);

  // For every page the book keeps ready, as they show while one turns.
  useEffect(() => {
    if (!isChosen(tongue)) return;
    let cancelled = false;
    for (let page = Math.max(1, currentPage - 4); page <= Math.min(TOTAL_PAGES, currentPage + 5); page++) {
      const name = `${tongue.code} ${page}`;
      pageOf(tongue, page)
        .then((map) => {
          if (!cancelled) setTranslations((all) => (all[name] === map ? all : { ...all, [name]: map }));
        })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [currentPage, tongue]);

  useEffect(() => {
    if (!savedTheme) return;
    document.documentElement.classList.remove("dark", "creme");
    if (savedTheme !== "light") document.documentElement.classList.add(savedTheme);
    try { localStorage.setItem("quran-theme", savedTheme); } catch {}
  }, [savedTheme]);

  useEffect(() => {
    document.documentElement.style.setProperty("--ml-font-size", `${mlFontSize}%`);
    document.documentElement.style.setProperty("--ml-scale", `${mlFontSize / 100}`);
    const labelSpace = `${1.5 * (mlFontSize / 100)}rem`;
    document.documentElement.style.setProperty("--ml-label-space", labelSpace);
    try { localStorage.setItem("quran-ml-font-size", mlFontSize.toString()); } catch {}
  }, [mlFontSize]);

  useEffect(() => {
    document.documentElement.style.setProperty("--ar-font-scale", `${arFontSize / 100}`);
    try { localStorage.setItem("quran-ar-font-size", arFontSize.toString()); } catch {}
  }, [arFontSize]);

  useEffect(() => {
    document.documentElement.style.setProperty("--lh-scale", `${lineHeight / 100}`);
    try { localStorage.setItem("quran-line-height", lineHeight.toString()); } catch {}
  }, [lineHeight]);

  useEffect(() => {
    try { localStorage.setItem("quran-reciter", reciter.id); } catch {}
  }, [reciter]);

  useEffect(() => {
    try {
      localStorage.setItem("quran-playback-rate-arabic", playerArabicPlaybackRate.toString());
      localStorage.setItem("quran-playback-rate", playerArabicPlaybackRate.toString());
    } catch {}
  }, [playerArabicPlaybackRate]);

  useEffect(() => {
    try {
      localStorage.setItem("quran-playback-rate-malayalam", playerMalayalamPlaybackRate.toString());
    } catch {}
  }, [playerMalayalamPlaybackRate]);

  useEffect(() => {
    try { localStorage.setItem("quran-repeat-mode", playerRepeatMode); } catch {}
  }, [playerRepeatMode]);

  useEffect(() => {
    setCurrentAyahIndex(0);
    if (showSwipeWBW) setAudioVisible(false);
  }, [currentPage, showSwipeWBW]);

  const toggleTranslation = useCallback(() => {
    setShowTranslation((prev) => {
      const next = !prev;
      try { localStorage.setItem("quran-show-translation", next.toString()); } catch {}
      return next;
    });
  }, []);

  const toggleWordByWord = useCallback(() => {
    const next = !showWordByWord;
    setShowWordByWord(next);
    if (next) {
      setShowSwipeWBW(false);
      try { localStorage.setItem("quran-show-swipe-wbw", "false"); } catch {}
    }
    try { localStorage.setItem("quran-show-word-by-word", next.toString()); } catch {}
  }, [showWordByWord]);

  const toggleSwipe = useCallback(() => {
    const next = !showSwipeWBW;
    setShowSwipeWBW(next);
    if (next) {
      setShowWordByWord(false);
      try { localStorage.setItem("quran-show-word-by-word", "false"); } catch {}
    }
    try { localStorage.setItem("quran-show-swipe-wbw", next.toString()); } catch {}
  }, [showSwipeWBW]);

  const toggleTwoPageMode = useCallback(() => {
    if (isMobileScreen) return;
    setTwoPageMode((prev) => {
      const next = !prev;
      try { localStorage.setItem("quran-two-page-mode", next.toString()); } catch {}
      if (next) {
        setCurrentPage((p) => (p % 2 === 0 ? p - 1 : p));
      }
      return next;
    });
  }, [isMobileScreen]);

  const goToPage = useCallback((page: number) => {
    if (page >= 1 && page <= TOTAL_PAGES) {
      setHighlightVerseKey(null);
      setHighlightWord(null);
      setCurrentPage(effectiveTwoPageMode ? (page % 2 === 0 ? page - 1 : page) : page);
    }
  }, [effectiveTwoPageMode]);

  const goNext = useCallback(() => {
    setHighlightVerseKey(null);
    setHighlightWord(null);
    setCurrentPage((prev) => {
      const step = effectiveTwoPageMode ? 2 : 1;
      return prev + step <= TOTAL_PAGES ? prev + step : prev;
    });
  }, [effectiveTwoPageMode]);

  const goPrev = useCallback(() => {
    setHighlightVerseKey(null);
    setHighlightWord(null);
    setCurrentPage((prev) => {
      const step = effectiveTwoPageMode ? 2 : 1;
      return prev - step >= 1 ? prev - step : prev;
    });
  }, [effectiveTwoPageMode]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement)?.isContentEditable
      ) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goNext, goPrev]);

  const touchStartX = useRef(0);
  const touchStartY = useRef(0);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (effectiveTwoPageMode) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 50) {
      // In RTL (Arabic Mushaf), swiping right turns the page forward (increases page)
      if (dx > 0) goNext();
      else goPrev();
    }
  }, [effectiveTwoPageMode, goNext, goPrev]);

  const handleVerseChange = useCallback((key: string | null) => {
    setHighlightVerseKey(key);
    if (key) {
      setActiveAyahSheetKey((prev) => (prev !== null ? key : null));
    }
  }, []);

  const ayahs = useMemo(() => {
    const leftAyahs = pageData?.ayahs || [];
    const rightAyahs = pageDataRight?.ayahs;
    if (!effectiveTwoPageMode || !rightAyahs) return leftAyahs;
    return [...leftAyahs, ...rightAyahs];
  }, [effectiveTwoPageMode, pageData?.ayahs, pageDataRight?.ayahs]);

  // A page that has been open this long has been read.
  useEffect(() => {
    if (!ayahs.length) return;
    const read = setTimeout(() => markRead(ayahs.map((a) => `${a.surah.number}:${a.numberInSurah}`)), 20_000);
    return () => clearTimeout(read);
  }, [ayahs]);

  // What is around the mushaf shows where it is open, and can turn it.
  const lastPage = effectiveTwoPageMode ? Math.min(TOTAL_PAGES, currentPage + 1) : currentPage;
  const { close: stopSite } = usePlayer();
  const opening = useOpening();
  const openSettings = useCallback(() => {
    setSidebarTab("settings");
    setSidebarOpen(true);
  }, []);
  useEffect(() => stopSite(), [stopSite]);
  useEffect(() => connect(goToPage, openSettings), [goToPage, openSettings]);
  useEffect(() => showOpening(openingAt(currentPage, lastPage)), [currentPage, lastPage, goToPage, openSettings]);

  // A link to another page, followed while the mushaf is open.
  const shown = useRef({ currentPage, lastPage });
  useEffect(() => {
    shown.current = { currentPage, lastPage };
  }, [currentPage, lastPage]);
  useEffect(() => {
    const named = pageIn(path);
    if (named && (named < shown.current.currentPage || named > shown.current.lastPage)) goToPage(named);
  }, [path, goToPage]);

  // A recitation begins at the ayah that is lit, or else with the page, and runs to the end of its surah.
  const take = useTake();
  const toggleRecite = () => {
    if (take) return isOpen(take) ? stopTake() : closeTake();
    const first = ayahs[0];
    if (!first) return;
    const [surah, ayah] = highlightVerseKey?.split(":").map(Number) ?? [first.surah.number, first.numberInSurah];
    setHighlightVerseKey(null);
    setHighlightWord(null);
    setPlayMalayalamRequest(null);
    if (showSwipeWBW) toggleSwipe();
    offerTake({ surah, from: ayah, to: SURAHS[surah - 1].ayahs });
  };
  // The pages turn with the voice, and at the last word of one the next is already there.
  const heardAt = isOpen(take) && take?.current ? nameOf(take.current) : null;
  useEffect(() => {
    if (!heardAt) return;
    const [s, a, w] = heardAt.split(":").map(Number);
    const at = pageOfAyah(s, a);
    if (at < shown.current.currentPage || at > shown.current.lastPage) return goToPage(at);
    const over = document.querySelector(`[data-word="${s}:${a}:${w}"]`) && !document.querySelector(`[data-word="${s}:${a}:${w + 1}"]`);
    if (over && a < SURAHS[s - 1].ayahs && pageOfAyah(s, a + 1) > shown.current.lastPage) goToPage(at + 1);
  }, [heardAt, goToPage]);

  // Word by word the lines scroll within the frame, and follow what is recited.
  useEffect(() => {
    if (!showWordByWord || !highlightVerseKey) return;
    const heard = document.querySelector(".wbw-group-ar-highlighted, .wbw-group-ml-highlighted") ?? document.querySelector(".wbw-active .mushaf-word.highlighted");
    const pane = heard?.closest(".mushaf-container");
    if (!heard || !pane) return;
    const [a, b] = [pane.getBoundingClientRect(), heard.getBoundingClientRect()];
    if (b.top < a.top || b.bottom > a.bottom - 24) pane.scrollBy({ top: b.top - a.top - 16, behavior: moves() ? "smooth" : "auto" });
  }, [showWordByWord, highlightVerseKey, highlightWord]);

  const whole = useWhole();
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("input, select, textarea")) return;
      if (e.key.toLowerCase() === "f") setWhole(!whole);
      else if (e.key === "Escape" && whole && !document.querySelector(".scrim")) setWhole(false);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [whole]);

  const surahName = pageData?.ayahs[0]?.surah.englishName;
  const juzNumber = pageData?.ayahs[0]?.juz;
  const at = opening ?? openingAt(currentPage, lastPage);
  const surah = SURAHS[at.surah - 1];
  const aura = auraOfSurah(at.surah);

  const pageLabel = effectiveTwoPageMode && currentPage + 1 <= TOTAL_PAGES
    ? `${currentPage}–${currentPage + 1}`
    : `${currentPage}`;

  const handleVerseClick = useCallback((key: string) => {
    setHighlightVerseKey((prev) => (prev === key ? null : key));
  }, []);

  // While a recitation is checked, nothing else is to be heard.
  const checks = useRef(false);
  useEffect(() => void (checks.current = !!take), [take]);
  const handlePlayOnly = useCallback((key: string) => {
    if (checks.current) return handleVerseClick(key);
    setPlayMalayalamRequest({ verseKey: key, only: true, timestamp: Date.now() });
  }, [handleVerseClick]);
  const handleSayWords = useCallback((key: string, positions: number[]) => {
    if (!checks.current) sayWords(key, positions);
  }, []);
  // A word that is said alone is lit as one that is recited.
  const said = useSaid();
  const litWord = useMemo<HighlightWord | null>(() => {
    if (!said) return highlightWord;
    const [s, a, w] = said.split(":");
    return { verseKey: `${s}:${a}`, wordIndex: +w - 1, wordIndices: [+w - 1] };
  }, [said, highlightWord]);

  const renderMushafPage = useCallback(
    (pageNum: number, isSingle: boolean = !effectiveTwoPageMode) => (
      <MushafPage
        key={`${pageNum}-${isSingle ? "single" : "double"}`}
        currentPage={pageNum}
        isSinglePage={isSingle}
        highlightVerseKey={highlightVerseKey}
        highlightWord={litWord}
        onVerseClick={handleVerseClick}
        showTranslation={showTranslation}
        translationMap={translations[`${tongue.code} ${pageNum}`] ?? null}
        showWordByWord={showWordByWord}
        onOpenAyahSheet={handleOpenAyahSheet}
        onPlayAyah={handlePlayAyah}
        onPlayOnly={handlePlayOnly}
        onSayWords={handleSayWords}
        activeAyahSheetKey={activeAyahSheetKey}
        onAyahSheetChange={setActiveAyahSheetKey}
        hoverDelay={hoverDelay}
        hoverFontSize={hoverFontSize}
      />
    ),
    [
      effectiveTwoPageMode,
      highlightVerseKey,
      litWord,
      tongue,
      handlePlayOnly,
      handleSayWords,
      handleVerseClick,
      showTranslation,
      translations,
      showWordByWord,
      handleOpenAyahSheet,
      handlePlayAyah,
      activeAyahSheetKey,
      hoverDelay,
      hoverFontSize,
    ]
  );

  const isMushafMode = !showSwipeWBW && !simpleMode && (!showTranslation || showWordByWord);

  return (
    <ErrorBoundary>
    <div className="contents" style={auraStyle(aura)}>
    <Sky aura={aura} still />
    <h1 className="sr-only">Page {pageLabel} of the mushaf{surahName && `, ${surahName}`}</h1>
    <div className="mobile-layout" data-audio={audioVisible || !!take || undefined}>
      <header className="mushaf-head">
        <DotNumber text={`${currentPage}`} height={30} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[19px] leading-tight font-bold tracking-[-0.035em]">{surah.name}</p>
          <p className="truncate text-[13px] tabular-nums">
            {lastPage > currentPage && `to ${lastPage}, `}Juz {at.juz}
          </p>
        </div>
        <p lang="ar" className="arabic px-3 text-[34px] leading-[1.25] max-sm:hidden">{surah.arabic}</p>
        <PageSide page={currentPage} />
        <button type="button" className="icon-btn" aria-haspopup="dialog" aria-label={`Language: ${tongue.english}`} title={`Language: ${tongue.english}`} onClick={openSettings}>
          <Qalam name="globe" size={21} nuqta="var(--mid)" />
        </button>
        <button
          type="button"
          onClick={() => setTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length])}
          className="icon-btn"
          title={`Theme: ${THEME_NAMES[theme]}`}
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun /> : <Qalam name={theme === "creme" ? "mushaf" : "moon"} size={21} nuqta="var(--mid)" />}
        </button>
        <button type="button" className="chip" aria-haspopup="dialog" onClick={() => { setSidebarTab("navigate"); setSidebarOpen(true); }}>
          Surahs
        </button>
      </header>

      <div
        className={`mobile-content ${isMushafMode ? "mushaf-mode" : ""}`}
        data-view={showSwipeWBW ? "swipe" : effectiveTwoPageMode ? "two" : isMushafMode ? "one" : "list"}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="w-full h-full flex-1 flex flex-col justify-center items-center min-h-0" style={{ display: simpleMode ? "none" : "flex" }}>
          <div className="swipe-stage" style={{ display: showSwipeWBW ? "block" : "none" }}>
            <SwipeWBWView
              ayahs={ayahs}
              currentPage={currentPage}
              mlFontSize={mlFontSize}
              currentAyahIndex={currentAyahIndex}
              onAyahIndexChange={setCurrentAyahIndex}
              translationMap={translationMap}
              highlightVerseKey={litWord?.verseKey ?? highlightVerseKey}
              highlightWord={litWord}
              onSay={handleSayWords}
            />
          </div>
          {!showSwipeWBW && (
            <div className="page-and-meaning">
              <Book page={currentPage} last={lastPage} onTurn={goToPage}>
                {effectiveTwoPageMode ? (
                  <PageFlipBook
                    currentPage={currentPage}
                    twoPageMode={true}
                    onPageChange={goToPage}
                    renderPage={(p) => renderMushafPage(p, false)}
                  />
                ) : (
                  <div className="quran-single-page-wrapper">
                    <div className="quran-single-page-container">
                      {renderMushafPage(currentPage, true)}
                    </div>
                  </div>
                )}
              </Book>
              {isMushafMode && (
                <Meaning
                  ayahs={ayahs}
                  translations={translationMap}
                  current={highlightVerseKey}
                  onPick={handleVerseClick}
                  onPlay={handlePlayAyah}
                  onOpen={handleOpenAyahSheet}
                  onOnly={handlePlayOnly}
                />
              )}
            </div>
          )}
          {error && (
            <div className="px-4 py-4">
              <Problem icon="warn" text={error}>
                <button type="button" className="chip" onClick={() => setRetryCount((c) => c + 1)}>
                  <Qalam name="replay" size={17} />
                  Retry
                </button>
              </Problem>
            </div>
          )}
        </div>
        <div style={{ display: simpleMode ? "block" : "none" }}>
          <QuranPage pageData={pageData} currentPage={currentPage} loading={false} />
        </div>
      </div>

      <Tools
        page={currentPage}
        last={lastPage}
        onTurn={goToPage}
        onNext={goNext}
        onPrevious={goPrev}
        twoPages={effectiveTwoPageMode}
        onTwoPages={toggleTwoPageMode}
        words={showWordByWord}
        onWords={toggleWordByWord}
        swipe={showSwipeWBW}
        onSwipe={toggleSwipe}
        translation={showTranslation}
        onTranslation={toggleTranslation}
        reciting={!!take}
        onRecite={toggleRecite}
        whole={whole}
        onWhole={() => setWhole(!whole)}
        onSettings={openSettings}
      >
        <ShortcutLegend />
      </Tools>

      <div
        className="mobile-player"
        style={{
          display: audioVisible || take ? "block" : "none",
        }}
      >
        {take ? <ReciteBar /> : <AudioPlayer
          ayahs={ayahs}
          reciter={reciter}
          onReciterChange={setReciter}
          onVerseChange={handleVerseChange}
          onWordHighlight={(word) => setHighlightWord(word)}
          audioMode={audioMode}
          tongue={tongue}
          spoken={spoken}
          onAudioModeChange={setAudioMode}
          highlightVerseKey={highlightVerseKey}
          currentPage={currentPage}
          onPageComplete={goNext}
          arabicPlaybackRate={playerArabicPlaybackRate}
          onArabicPlaybackRateChange={handleArabicPlaybackRateChange}
          malayalamPlaybackRate={playerMalayalamPlaybackRate}
          onMalayalamPlaybackRateChange={handleMalayalamPlaybackRateChange}
          repeatMode={playerRepeatMode}
          onRepeatModeChange={handleRepeatModeChange}
          playRequest={playMalayalamRequest}
        />}
      </div>
    </div>

    {savedTheme && createPortal(
    <div className="contents" style={auraStyle(aura)}>
    <Sidebar
      isOpen={sidebarOpen}
      tab={sidebarTab}
      onTabChange={setSidebarTab}
      onClose={() => setSidebarOpen(false)}
      onGoToPage={goToPage}
      currentPage={currentPage}
      showWordByWord={showWordByWord}
      onToggleWordByWord={toggleWordByWord}
      showSwipeWBW={showSwipeWBW}
      onToggleSwipe={toggleSwipe}
      showTranslation={showTranslation}
      onToggleTranslation={toggleTranslation}
      audioVisible={audioVisible}
      onToggleAudioVisible={() => setAudioVisible((v) => !v)}
      twoPageMode={effectiveTwoPageMode}
      disableTwoPageMode={isMobileScreen}
      onToggleTwoPageMode={toggleTwoPageMode}
      mlFontSize={mlFontSize}
      onMlFontSizeChange={setMlFontSize}
      arFontSize={arFontSize}
      onArFontSizeChange={setArFontSize}
      lineHeight={lineHeight}
      onLineHeightChange={setLineHeight}
      surahName={surahName}
      juzNumber={juzNumber}
      reciter={reciter}
      onReciterChange={setReciter}
      theme={theme}
      onThemeChange={setTheme}
      hoverDelay={hoverDelay}
      onHoverDelayChange={handleHoverDelayChange}
      hoverFontSize={hoverFontSize}
      onHoverFontSizeChange={handleHoverFontSizeChange}
    />
    </div>,
    document.body)}
    <GeminiToast />
    </div>
    </ErrorBoundary>
  );
}

/** Which side of the open mushaf a page is on. Odd ones are on the right. */
function PageSide({ page }: { page: number }) {
  const title = `${page % 2 === 1 ? "Right" : "Left"} page (Page ${page})`;
  return (
    <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" role="img" aria-label={title}>
      <title>{title}</title>
      <path d="M12 6.4C9 4.4 6 4.2 3 5v13.4c3-.8 6-.6 9 1.4 3-2 6-2.2 9-1.4V5c-3-.8-6-.6-9 1.4Z" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" />
      <path d={page % 2 === 1 ? "M12 6.4c3-2 6-2.2 9-1.4v13.4c-3-.8-6-.6-9 1.4Z" : "M12 6.4C9 4.4 6 4.2 3 5v13.4c3-.8 6-.6 9 1.4Z"} fill="var(--accent)" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}

/** Drawn like the other icons, since their font has no sun: strokes of a reed around a nuqta. */
function Sun() {
  return (
    <svg viewBox="0 0 24 24" className="h-[21px] w-[21px]" aria-hidden>
      <path d="M12 7.4 16.6 12 12 16.6 7.4 12Z" fill="var(--glow)" />
      <path d="M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.4 5.4l1.4 1.4M17.2 17.2l1.4 1.4M5.4 18.6l1.4-1.4M17.2 6.8l1.4-1.4" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}
