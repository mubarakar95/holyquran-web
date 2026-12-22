"use client";

import { loadTexts as loadQuran } from "@/lib/texts";
import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { SURAH_NAMES } from "@/lib/qcf4";
import AuthModal from "@/components/AuthModal";
import AuraCard from "@/components/glass/AuraCard";
import DotNumber from "@/components/glass/DotNumber";
import Problem from "@/components/glass/Problem";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import Screen from "@/components/glass/Screen";
import Sky from "@/components/glass/Sky";
import { Bead, IconButton, LitButton, Meter, Segments, Spinner } from "@/components/glass/kit";
import {
  loadMushtabihat,
  filterByJuzRange,
  fetchPairTexts,
  shuffle,
  isBookmarked,
  toggleBookmark,
  getBookmarkedPairs,
  syncBookmarksToSupabase,
  loadBookmarksFromSupabase,
  isHidden,
  toggleHidden,
  filterHidden,
  getHiddenPairs,
  syncHiddenToSupabase,
  loadHiddenFromSupabase,
  discoverSimilarPairs,
  type MushtabihatPair,
} from "@/lib/mushtabihat";

type View = "select" | "quiz" | "saved" | "hidden" | "browse" | "discover";

export default function MushtabihatPage() {
  const [view, setView] = useState<View>("select");
  const [startJuz, setStartJuz] = useState(29);
  const [endJuz, setEndJuz] = useState(30);
  const [allPairs, setAllPairs] = useState<MushtabihatPair[]>([]);
  const [loading, setLoading] = useState(false);

  const [quizPairs, setQuizPairs] = useState<MushtabihatPair[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [showingAyah1, setShowingAyah1] = useState(true);
  const [loadingText, setLoadingText] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [savedPairs, setSavedPairs] = useState<MushtabihatPair[]>([]);
  const [hiddenPairs, setHiddenPairs] = useState<MushtabihatPair[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [browseSearch, setBrowseSearch] = useState("");
  const [texts, setTexts] = useState<string[][] | null>(null);
  const [discoverPairs, setDiscoverPairs] = useState<MushtabihatPair[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{ verseKey: string; text: string; matchStart: number; matchEnd: number }[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    loadMushtabihat().then(setAllPairs);
    loadQuran("ar").then(setTexts, () => {});

    import("@/lib/supabase/client").then(({ createClient }) => {
      const supabase = createClient();
      supabase.auth.getUser().then(({ data }) => {
        if (data.user) {
          setUserId(data.user.id);
          setUserEmail(data.user.email || null);
          loadBookmarksFromSupabase(data.user.id);
          loadHiddenFromSupabase(data.user.id);
        }
      });
    });
  }, []);

  const startQuiz = useCallback(() => {
    setLoading(true);
    loadMushtabihat().then((pairs) => {
      const filtered = filterHidden(filterByJuzRange(pairs, startJuz, endJuz));
      if (filtered.length === 0) {
        setLoading(false);
        return;
      }
      const shuffled = shuffle(filtered);
      setQuizPairs(shuffled);
      setCurrentIdx(0);
      setRevealed(false);
      setShowingAyah1(true);
      setView("quiz");
      setLoading(false);
    });
  }, [startJuz, endJuz]);

  const currentPair = quizPairs[currentIdx];

  const loadTexts = useCallback(async () => {
    if (!currentPair || (currentPair.text1 && currentPair.text2)) return;
    setLoadingText(true);
    const { text1, text2 } = await fetchPairTexts(currentPair);
    setQuizPairs((prev) => {
      const updated = [...prev];
      updated[currentIdx] = { ...updated[currentIdx], text1, text2 };
      return updated;
    });
    setLoadingText(false);
  }, [currentPair, currentIdx]);

  useEffect(() => {
    if (view === "quiz" && currentPair) loadTexts();
  }, [view, currentPair, loadTexts]);

  useEffect(() => {
    if (currentPair) {
      setBookmarked(isBookmarked(currentPair));
      setHidden(isHidden(currentPair));
    }
  }, [currentPair]);

  const handleReveal = () => setRevealed(true);

  const handleNext = () => {
    if (currentIdx < quizPairs.length - 1) {
      setCurrentIdx((i) => i + 1);
      setRevealed(false);
      setShowingAyah1(Math.random() > 0.5);
    }
  };

  const handlePrev = () => {
    if (currentIdx > 0) {
      setCurrentIdx((i) => i - 1);
      setRevealed(false);
    }
  };

  function stripDiacritics(text: string): string {
    return text
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u0610-\u061A]/g, "")
      .replace(/ٱ/g, "ا")  // normalize hamza-wasl to regular alef
      .replace(/أ/g, "ا").replace(/إ/g, "ا").replace(/آ/g, "ا")  // normalize alef variants
      .replace(/ة/g, "ه")  // normalize ta-marbuta to ha
      .replace(/ى/g, "ي")  // normalize alef-maksura to ya
      .replace(/\s+/g, " ")
      .trim();
  }

  const runSearch = async () => {
    setSearchLoading(true);
    setSearchResults([]);
    const res = await fetch("/quran-text.json");
    const surahs: { id: number; name: string; verses: { id: number; text: string }[] }[] = await res.json();

    const versePageMap: Record<string, number> = await fetch("/verse-page-map.json").then((r) => r.json());
    const JUZ_START = [0,1,22,42,62,82,102,122,142,162,182,202,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582,600];
    const getJuz = (vk: string) => {
      const page = versePageMap[vk] || 1;
      for (let j = 30; j >= 1; j--) { if (page >= JUZ_START[j]) return j; }
      return 30;
    };

    const query = stripDiacritics(searchQuery.trim());
    const results: { verseKey: string; text: string; matchStart: number; matchEnd: number }[] = [];

    for (const surah of surahs) {
      for (const verse of surah.verses) {
        const vk = `${surah.id}:${verse.id}`;
        const juz = getJuz(vk);
        if (juz < startJuz || juz > endJuz) continue;
        const stripped = stripDiacritics(verse.text);
        const idx = stripped.indexOf(query);
        if (idx >= 0) {
          results.push({ verseKey: vk, text: verse.text, matchStart: idx, matchEnd: idx + query.length });
        }
      }
    }

    setSearchResults(results);
    setSearchLoading(false);
  };

  function highlightMatch(text: string, query: string): string {
    if (!query.trim()) return text;
    const stripped = stripDiacritics(text);
    const qStripped = stripDiacritics(query);
    const idx = stripped.indexOf(qStripped);
    if (idx < 0) return text;
    // Find character positions in original text that correspond to the stripped match
    let origIdx = 0;
    let strippedIdx = 0;
    while (strippedIdx < idx && origIdx < text.length) {
      if (!/[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u0610-\u061A]/.test(text[origIdx])) {
        strippedIdx++;
      }
      origIdx++;
    }
    const matchStart = origIdx;
    let matchLen = 0;
    let matchedStripped = 0;
    while (matchedStripped < qStripped.length && origIdx < text.length) {
      if (!/[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u0610-\u061A]/.test(text[origIdx])) {
        matchedStripped++;
      }
      origIdx++;
      matchLen++;
    }
    // Include trailing diacritics
    while (origIdx < text.length && /[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u0610-\u061A]/.test(text[origIdx])) {
      origIdx++;
      matchLen++;
    }
    const before = text.slice(0, matchStart);
    const match = text.slice(matchStart, matchStart + matchLen);
    const after = text.slice(matchStart + matchLen);
    return `${before}<span class="found">${match}</span>${after}`;
  }

  const openTab = (tab: View) => {
    if (tab === "saved") loadMushtabihat().then((pairs) => setSavedPairs(getBookmarkedPairs(pairs)));
    if (tab === "hidden") loadMushtabihat().then((pairs) => setHiddenPairs(getHiddenPairs(pairs)));
    if (tab === "browse") setBrowseSearch("");
    setView(tab);
  };

  if (view === "quiz" && quizPairs.length === 0) {
    return (
      <>
        <Sky aura="orchid" />
        <Screen title="Mushtabihat" aura="orchid" onBack={() => setView("select")}>
          <Problem icon="info" text="No mushtabihat pairs found in this range.">
            <button type="button" className="chip" onClick={() => setView("select")}>Go back</button>
          </Problem>
        </Screen>
      </>
    );
  }

  if (view === "quiz" && currentPair) {
    const first = { ayah: currentPair.ayah1, text: currentPair.text1, surah: currentPair.surah1 };
    const second = { ayah: currentPair.ayah2, text: currentPair.text2, surah: currentPair.surah2 };
    const [shown, hiddenVerse] = showingAyah1 ? [first, second] : [second, first];

    return (
      <>
        <Sky aura="orchid" />
        <Screen
          title="Mushtabihat"
          aura="orchid"
          onBack={() => setView("select")}
          actions={
            <>
              <span className="pr-1 text-[14px] font-semibold">{currentIdx + 1} / {quizPairs.length}</span>
              <IconButton
                icon="bookmark"
                size={20}
                className={bookmarked ? "on" : ""}
                nuqta={bookmarked ? "var(--mid)" : undefined}
                aria-pressed={bookmarked}
                label={bookmarked ? "Remove bookmark" : "Bookmark this pair"}
                onClick={() => {
                  setBookmarked(toggleBookmark(currentPair));
                  if (userId) syncBookmarksToSupabase(userId);
                }}
              />
              <IconButton
                icon="eyeOff"
                size={20}
                className={hidden ? "on" : ""}
                aria-pressed={hidden}
                label={hidden ? "Show this pair" : "Not useful — skip in future"}
                onClick={() => {
                  const added = toggleHidden(currentPair);
                  setHidden(added);
                  if (userId) syncHiddenToSupabase(userId);
                  if (added) handleNext();
                }}
              />
            </>
          }
        >
          <Meter
            className="mb-4"
            parts={[{ share: (currentIdx + 1) / quizPairs.length, colour: "linear-gradient(90deg, var(--mid), var(--glow))" }]}
          />

          <div key={currentIdx} className="grid gap-3 lg:flex-1 lg:auto-rows-fr">
            <section className="card rise flex flex-col p-5">
              <Ref ayah={shown.ayah} surah={shown.surah} />
              {loadingText ? (
                <p className="flex justify-center py-6"><Spinner label="Loading verse" /></p>
              ) : (
                <p className="arabic verse my-auto pt-2 lg:!text-[36px]">{shown.text || "—"}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {currentPair.similarity != null && <Tag text={`${currentPair.similarity}% match`} strong />}
                {currentPair.origin && <Tag text={currentPair.origin === "waqar" ? "Qari-curated" : "srmdn"} />}
                {currentPair.category && <Tag text={currentPair.category.replace("_", " ")} />}
              </div>
            </section>

            {revealed ? (
              <section className="card rise flex flex-col p-5">
                <Ref ayah={hiddenVerse.ayah} surah={hiddenVerse.surah} />
                <p className="arabic verse my-auto pt-2 lg:!text-[36px]">{hiddenVerse.text || "—"}</p>
                {currentPair.note && (
                  <p className="mt-3 rounded-[16px] bg-[var(--track)] p-3.5 text-[14px] leading-relaxed">{currentPair.note}</p>
                )}
              </section>
            ) : (
              <AuraCard aura="orchid" onClick={handleReveal} className="rise h-40 w-full lg:h-full">
                <span className="flex h-full flex-col items-center justify-center gap-3 text-[15px] font-semibold">
                  <Bead icon="eye" size={48} />
                  Tap to reveal the similar verse
                </span>
              </AuraCard>
            )}
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button type="button" onClick={handlePrev} disabled={currentIdx === 0} className="chip !min-h-12 flex-1 !text-[15px]">
              Previous
            </button>
            <LitButton className="flex-1" onClick={handleNext} disabled={currentIdx === quizPairs.length - 1}>Next</LitButton>
          </div>
        </Screen>
      </>
    );
  }

  const inRange = filterHidden(filterByJuzRange(allPairs, startJuz, endJuz));
  const verse = (key: string) => {
    const [surah, ayah] = key.split(":").map(Number);
    return texts?.[surah - 1]?.[ayah - 1] ?? "";
  };

  const juzRange = (
    <section className="card grid grid-cols-2 gap-2 p-3.5">
      <JuzSelect
        label="From"
        value={startJuz}
        onChange={(v) => {
          setStartJuz(v);
          if (v > endJuz) setEndJuz(v);
        }}
      />
      <JuzSelect label="To" value={endJuz} from={startJuz} onChange={(v) => setEndJuz(Math.max(startJuz, v))} />
    </section>
  );

  return (
    <>
      <Sky aura="orchid" />
      <Screen title="Similar verses" aura="orchid" wide>
        <div className="mb-4 max-w-[640px]">
          <Segments
            label="Mushtabihat"
            options={[
              { value: "select", label: "Practice" },
              { value: "browse", label: "Browse" },
              { value: "saved", label: "Saved" },
              { value: "hidden", label: "Hidden" },
              { value: "discover", label: "Discover" },
            ]}
            value={view}
            onChange={openTab}
          />
        </div>

        {view === "saved" ? (
          savedPairs.length === 0 ? (
            <Empty icon="bookmark" title="No saved pairs yet" text="Bookmark pairs during practice to save them here" />
          ) : (
            <div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
              {savedPairs.map((p) => (
                <PairCard
                  key={`${p.ayah1}-${p.ayah2}`}
                  pair={p}
                  action={
                    <IconButton
                      icon="bookmarkOff"
                      size={19}
                      label="Remove bookmark"
                      onClick={() => {
                        toggleBookmark(p);
                        setSavedPairs((prev) => prev.filter((x) => x.ayah1 !== p.ayah1 || x.ayah2 !== p.ayah2));
                        if (userId) syncBookmarksToSupabase(userId);
                      }}
                    />
                  }
                >
                  {p.note && <p className="text-[14px] leading-relaxed text-[var(--muted)]">{p.note}</p>}
                </PairCard>
              ))}
            </div>
          )
        ) : view === "hidden" ? (
          hiddenPairs.length === 0 ? (
            <Empty icon="eyeOff" title="No hidden pairs" text="Mark pairs as “not useful” during practice to hide them" />
          ) : (
            <div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
              {hiddenPairs.map((p) => (
                <PairCard
                  key={`${p.ayah1}-${p.ayah2}`}
                  pair={p}
                  action={
                    <button
                      type="button"
                      className="chip"
                      onClick={() => {
                        toggleHidden(p);
                        setHiddenPairs((prev) => prev.filter((x) => x.ayah1 !== p.ayah1 || x.ayah2 !== p.ayah2));
                        if (userId) syncHiddenToSupabase(userId);
                      }}
                    >
                      Unhide
                    </button>
                  }
                >
                  {p.note && <p className="text-[14px] leading-relaxed text-[var(--muted)]">{p.note}</p>}
                </PairCard>
              ))}
            </div>
          )
        ) : view === "discover" ? (
          <>
            <div className="max-w-[640px] space-y-3">
              <p className="px-2 text-[14px] leading-relaxed text-[var(--muted)]">
                Search Quran text within a juz range. Type an Arabic phrase to find all verses containing it.
              </p>
              {juzRange}
              <div className="flex items-center gap-2">
                <div className="field min-w-0 flex-1">
                  <Qalam name="search" size={19} />
                  <input
                    type="text"
                    aria-label="Arabic text"
                    placeholder="إن الذين آمنوا"
                    dir="auto"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && searchQuery.trim()) runSearch();
                    }}
                  />
                </div>
                <LitButton icon="search" onClick={runSearch} disabled={searchLoading || !searchQuery.trim()}>
                  {searchLoading ? "..." : "Search"}
                </LitButton>
              </div>
              {searchResults.length > 0 && (
                <p className="px-2 text-[13px] font-semibold tabular-nums">{searchResults.length} verses found</p>
              )}
            </div>

            <div className="mt-3 grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
              {searchResults.map((r) => (
                <article key={r.verseKey} className="card p-4">
                  <Ref ayah={r.verseKey} surah={parseInt(r.verseKey.split(":")[0])} />
                  <p className="arabic verse mt-1 !text-[21px]" dangerouslySetInnerHTML={{ __html: highlightMatch(r.text, searchQuery) }} />
                </article>
              ))}
            </div>
          </>
        ) : view === "browse" ? (
          <>
            <div className="field mb-3 max-w-[640px]">
              <Qalam name="search" size={19} />
              <input
                type="text"
                aria-label="Search pairs"
                placeholder="Surah name or verse ref..."
                value={browseSearch}
                onChange={(e) => setBrowseSearch(e.target.value)}
              />
            </div>
            {(() => {
            const q = browseSearch.toLowerCase().trim();
            const matching = allPairs.filter((p) => {
              if (!q) return true;
              const name1 = (SURAH_NAMES[p.surah1]?.englishName || "").toLowerCase();
              const name2 = (SURAH_NAMES[p.surah2]?.englishName || "").toLowerCase();
              return (
                p.ayah1.includes(q) || p.ayah2.includes(q) ||
                name1.includes(q) || name2.includes(q)
              );
            });
            const filtered = matching.slice(0, 50);

              return filtered.length === 0 ? (
                <Empty icon="search" title="No pairs found" />
              ) : (
                <>
                  <div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
                    {filtered.map((p) => (
                      <PairCard key={`${p.ayah1}-${p.ayah2}`} pair={p} action={<Tag text={`${p.similarity}%`} strong />}>
                        {[p.ayah1, p.ayah2].map((ayah, i) => (
                          <p key={ayah} className={`arabic verse !text-[21px] ${i ? "border-t border-[var(--hairline)]" : ""}`}>
                            {verse(ayah)}
                          </p>
                        ))}
                      </PairCard>
                    ))}
                  </div>
                  {matching.length > 50 && (
                    <p className="pt-4 text-center text-[13px] text-[var(--muted)]">Showing first 50 results</p>
                  )}
                </>
              );
            })()}
          </>
        ) : (
          <div className="practice">
            <div className="space-y-2">
              <p className="px-1 pb-1 text-[15px] leading-relaxed text-[var(--muted)]">
                Practice identifying similar-looking verses (مشتبهات) that are commonly confused during memorization. Select a juz range and test yourself.
              </p>
            {juzRange}
            <AuraCard aura="orchid" core={{ at: [0.5, 0.42], share: [0.46, 0.2] }} className="rise h-60 text-center">
              <span className="absolute top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-white">
                {allPairs.length > 0 ? (
                  <DotNumber text={`${inRange.length}`} height={36} />
                ) : (
                  <Spinner label="Loading pairs" />
                )}
              </span>
              <p className="absolute inset-x-0 bottom-5 text-[15px] font-semibold">pairs in selected range</p>
            </AuraCard>
            <LitButton className="w-full" onClick={startQuiz} disabled={loading || allPairs.length === 0}>
              {loading ? "Loading..." : "Start Practice"}
            </LitButton>

            <section className="card !rounded-[24px] px-4 py-2.5">
              {userId ? (
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{userEmail}</span>
                    <span className="block text-[13px] text-[var(--muted)]">Bookmarks & hidden pairs synced</span>
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const supabase = createClient();
                      await supabase.auth.signOut();
                      setUserId(null);
                      setUserEmail(null);
                    }}
                    className="chip"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setShowAuth(true)} className="flex w-full cursor-pointer items-center gap-3 text-left text-[14px] font-semibold">
                  <Qalam name="you" size={21} />
                  <span className="flex-1 py-1.5">Sign in to sync bookmarks & hidden pairs</span>
                  <Qalam name="chevronRight" size={18} />
                </button>
              )}
            </section>
            </div>
            <section aria-label="In this range" className="min-w-0">
              <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
                <h2 className="section-title">In this range</h2>
                <button type="button" className="chip" onClick={() => openTab("browse")}>Browse all {allPairs.length || ""}</button>
              </div>
              <div className="grid gap-2 xl:grid-cols-2">
                {inRange.slice(0, 8).map((p) => (
                  <PairCard key={`${p.ayah1}-${p.ayah2}`} pair={p} action={p.similarity != null && <Tag text={`${p.similarity}%`} strong />}>
                    {[p.ayah1, p.ayah2].map((ayah, i) => (
                      <p key={ayah} className={`arabic verse !text-[23px] ${i ? "border-t border-[var(--hairline)]" : ""}`}>{verse(ayah)}</p>
                    ))}
                  </PairCard>
                ))}
              </div>
            </section>
          </div>
        )}

        <AuthModal
          open={showAuth}
          onClose={() => setShowAuth(false)}
          onAuth={(u) => {
            setUserId(u.id);
            setUserEmail(u.email);
            loadBookmarksFromSupabase(u.id);
            loadHiddenFromSupabase(u.id);
          }}
        />
      </Screen>
    </>
  );
}

function Ref({ ayah, surah }: { ayah: string; surah: number }) {
  return (
    <p className="text-[13px] font-semibold tabular-nums">
      {ayah} <span className="ml-1 font-normal text-[var(--muted)]">{SURAH_NAMES[surah]?.englishName}</span>
    </p>
  );
}

function Tag({ text, strong }: { text: string; strong?: boolean }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums ${
        strong ? "bg-[var(--pill)] text-[var(--on-pill)]" : "bg-[var(--track)]"
      }`}
    >
      {text}
    </span>
  );
}

function PairCard({ pair, action, children }: { pair: MushtabihatPair; action: React.ReactNode; children: React.ReactNode }) {
  return (
    <article className="card p-4">
      <div className="mb-1 flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
          <Ref ayah={pair.ayah1} surah={pair.surah1} />
          <Qalam name="compare" size={16} nuqta="var(--mid)" />
          <Ref ayah={pair.ayah2} surah={pair.surah2} />
        </div>
        {action}
      </div>
      {children}
      {pair.category && <p className="mt-2.5"><Tag text={pair.category.replace("_", " ")} /></p>}
    </article>
  );
}

function JuzSelect({ label, value, from = 1, onChange }: { label: string; value: number; from?: number; onChange: (juz: number) => void }) {
  return (
    <label>
      <span className="eyebrow mb-1.5 block pl-3">{label}</span>
      <span className="field">
        <select value={value} onChange={(e) => onChange(parseInt(e.target.value))}>
          {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
            <option key={j} value={j} disabled={j < from}>Juz {j}</option>
          ))}
        </select>
        <Qalam name="chevronDown" size={18} />
      </span>
    </label>
  );
}

function Empty({ icon, title, text }: { icon: QalamName; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
      <Bead icon={icon} size={60} />
      <p className="mt-2 text-[17px] font-bold tracking-tight">{title}</p>
      {text && <p className="text-[14px] text-[var(--muted)]">{text}</p>}
    </div>
  );
}
