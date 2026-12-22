"use client";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { getAllProgress, type WordProgress } from "@/lib/vocabulary-progress";
import { loadVocabulary, loadVersePageMap, filterByScope, type VocabularyWord } from "@/lib/vocabulary";
import { SURAH_NAMES } from "@/lib/qcf4";
import FlashCardGame from "@/components/FlashCardGame";
import QuizMode from "@/components/QuizMode";
import AuthModal from "@/components/AuthModal";
import AuraCard from "@/components/glass/AuraCard";
import DotNumber from "@/components/glass/DotNumber";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import Screen from "@/components/glass/Screen";
import Sky from "@/components/glass/Sky";
import Ruler from "@/components/site/Ruler";
import WaveSeek from "@/components/glass/WaveSeek";
import { Bead, Meter, Segments, TINTS } from "@/components/glass/kit";
import type { AuraName } from "@/lib/aura";

type View = "menu" | "flashcard" | "quiz" | "mastery";

const MOST = { surah: 114, juz: 30, page: 604 };

type Scope = { type: "page" | "juz" | "surah"; value: number };

interface SurahMastery {
  number: number;
  name: string;
  englishName: string;
  total: number;
  mastered: number;
  learned: number;
  learning: number;
}

export default function LearnPage() {
  const [view, setView] = useState<View>("menu");
  const [scope, setScope] = useState<Scope>({ type: "surah", value: 1 });
  const [questionCount, setQuestionCount] = useState(10);
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [progressStats, setProgressStats] = useState({
    total: 0,
    mastered: 0,
    learned: 0,
    learning: 0,
    newWords: 0,
  });
  const [sample, setSample] = useState<VocabularyWord[]>([]);
  const [surahMastery, setSurahMastery] = useState<SurahMastery[]>([]);

  // Other pages lead here with a surah or a juz chosen, as in /learn?surah=18.
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search);
    for (const type of ["surah", "juz", "page"] as const) {
      const value = Number(asked.get(type));
      // The server cannot know it.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Number.isInteger(value) && value >= 1 && value <= MOST[type]) setScope({ type, value });
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUser({ id: data.user.id, email: data.user.email || "" });
      }
    });
  }, []);

  // Compute surah mastery + scope stats
  useEffect(() => {
    Promise.all([loadVocabulary(), loadVersePageMap()]).then(([vocab, vpm]) => {
      const progress = getAllProgress();

      // Surah mastery: group words by surah
      const surahMap = new Map<number, { total: number; mastered: number; learned: number; learning: number }>();
      for (let s = 1; s <= 114; s++) surahMap.set(s, { total: 0, mastered: 0, learned: 0, learning: 0 });

      for (const w of vocab.words) {
        if (!w.verses || w.verses.length === 0) continue;
        // Find which surahs this word belongs to
        const surahs = new Set<number>();
        for (const vk of w.verses) {
          surahs.add(parseInt(vk.split(":")[0]));
        }
        const p: WordProgress = progress[w.arabic];
        const status = p?.status || "new";

        for (const s of surahs) {
          const data = surahMap.get(s)!;
          data.total++;
          if (status === "mastered") data.mastered++;
          else if (status === "learned") data.learned++;
          else if (status === "learning") data.learning++;
        }
      }

      const mastery: SurahMastery[] = [];
      for (let s = 1; s <= 114; s++) {
        const data = surahMap.get(s)!;
        const info = SURAH_NAMES[s];
        mastery.push({
          number: s,
          name: info?.name || "",
          englishName: info?.englishName || "",
          total: data.total,
          mastered: data.mastered,
          learned: data.learned,
          learning: data.learning,
        });
      }
      setSurahMastery(mastery);

      // Scope stats
      const filtered = filterByScope(vocab.words, scope.type, scope.value, vpm);
      setSample(filtered.slice(0, 120));
      let mastered = 0, learned = 0, learning = 0;
      for (const w of filtered) {
        const p: WordProgress = progress[w.arabic];
        if (p?.status === "mastered") mastered++;
        else if (p?.status === "learned") learned++;
        else if (p?.status === "learning") learning++;
      }
      setProgressStats({
        total: filtered.length,
        mastered,
        learned,
        learning,
        newWords: filtered.length - mastered - learned - learning,
      });
    });
  }, [scope, refreshKey]);

  const masteredCount = useMemo(
    () => surahMastery.filter((s) => s.total > 0 && s.mastered === s.total).length,
    [surahMastery]
  );

  const overallMastered = useMemo(
    () => surahMastery.reduce((sum, s) => sum + s.mastered, 0),
    [surahMastery]
  );
  const overallLearned = useMemo(
    () => surahMastery.reduce((sum, s) => sum + s.mastered + s.learned, 0),
    [surahMastery]
  );
  const overallTotal = useMemo(
    () => surahMastery.reduce((sum, s) => sum + s.total, 0),
    [surahMastery]
  );

  const backToMenu = () => { setRefreshKey((k) => k + 1); setView("menu"); };
  const share = (part: number, whole: number) => (whole > 0 ? part / whole : 0);

  if (view === "flashcard" || view === "quiz") {
    return (
      <>
        <Sky aura="sky" />
        {view === "flashcard" ? (
          <FlashCardGame scopeType={scope.type} scopeValue={scope.value} onBack={backToMenu} />
        ) : (
          <QuizMode scopeType={scope.type} scopeValue={scope.value} questionCount={questionCount} onBack={backToMenu} />
        )}
      </>
    );
  }

  if (view === "mastery") {
    return (
      <>
        <Sky aura="sage" />
        <Screen title="Mastery Progress" aura="sage" onBack={() => setView("menu")} wide>
          <section className="card rise mb-3 p-5">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="title">Overall</h2>
              <span className="text-[14px] text-[var(--muted)] tabular-nums">{overallMastered}/{overallTotal} mastered</span>
            </div>
            <Meter
              parts={[
                { share: share(overallMastered, overallTotal), colour: TINTS.older },
                { share: share(overallLearned - overallMastered, overallTotal), colour: TINTS.fresh },
              ]}
            />
            <div className="mt-3 flex gap-5 text-[13px] tabular-nums">
              <Key colour={TINTS.older} text={`Mastered: ${overallMastered}`} />
              <Key colour={TINTS.fresh} text={`Learned: ${overallLearned - overallMastered}`} />
            </div>
          </section>

          <div className="index-grid">
            {surahMastery.map((s) => (
              <button
                type="button"
                key={s.number}
                onClick={() => { setScope({ type: "surah", value: s.number }); setView("menu"); }}
                className="card springy flex cursor-pointer items-center gap-3 !rounded-[22px] px-3.5 py-3 text-left"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--track)] text-[13px] font-semibold tabular-nums">
                  {s.number}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="mb-1.5 flex items-center gap-2 text-[14px]">
                    <span className="truncate font-semibold">{s.englishName}</span>
                    {s.total > 0 && s.mastered === s.total && (
                      <span className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-[var(--blue-ink)]">
                        <Qalam name="medal" size={16} /> Mastered
                      </span>
                    )}
                    <span className="ml-auto shrink-0 text-[13px] text-[var(--muted)] tabular-nums">{s.mastered}/{s.total}</span>
                  </span>
                  <Meter
                    className="!h-1.5"
                    parts={[
                      { share: share(s.mastered, s.total), colour: TINTS.older },
                      { share: share(s.learned, s.total), colour: TINTS.fresh },
                    ]}
                  />
                </span>
              </button>
            ))}
          </div>
        </Screen>
      </>
    );
  }

  const most = MOST[scope.type];

  return (
    <>
      <Sky aura="sage" />
      <Screen title="Learn the words" aura="sage" wide>
        <div className="bento learn">
          <section className="card flex flex-col gap-3 p-5 lg:col-span-4 lg:row-span-2 lg:overflow-y-auto">
            <h2 className="section-title">What to learn</h2>
            <Segments
              label="Select Scope"
              options={[
                { value: "surah", label: "Surah" },
                { value: "juz", label: "Juz" },
                { value: "page", label: "Page" },
                { value: "all", label: "All Words" },
              ]}
              value={scope.value === 0 ? "all" : scope.type}
              onChange={(t) =>
                setScope((s) => (t === "all" ? { type: "surah", value: 0 } : { type: t, value: Math.min(s.value || 1, MOST[t]) }))
              }
            />
            {scope.value !== 0 && (
              <label className="field">
                <Qalam name="search" size={19} />
                <input
                  type="number"
                  inputMode="numeric"
                  aria-label={`Which ${scope.type}`}
                  min={1}
                  max={most}
                  value={scope.value}
                  onChange={(e) => setScope((s) => ({ ...s, value: parseInt(e.target.value) || 1 }))}
                />
                <span className="shrink-0 text-[14px] text-[var(--muted)]">
                  {scope.type === "surah" ? SURAH_NAMES[scope.value]?.englishName : `of ${most}`}
                </span>
              </label>
            )}
            <div className="my-auto py-1">
              <div className="flex items-end gap-3">
                <DotNumber text={progressStats.total.toLocaleString("en")} height={38} />
                <p className="text-[13px] leading-snug text-[var(--muted)]">words here,<br />{progressStats.mastered + progressStats.learned} known to you</p>
              </div>
              <Meter
                className="mt-3"
                parts={[
                  { share: share(progressStats.mastered, progressStats.total), colour: TINTS.older },
                  { share: share(progressStats.learned, progressStats.total), colour: TINTS.fresh },
                ]}
              />
            </div>
            <div className="flex items-center gap-3 border-t border-[var(--hairline)] pt-3">
              <span className="text-[14px]">Quiz Questions</span>
              <WaveSeek
                label="Quiz Questions"
                min={5}
                max={50}
                step={5}
                value={questionCount}
                onChange={(e) => setQuestionCount(parseInt(e.target.value))}
              />
              <span className="w-6 text-right text-[15px] font-bold tabular-nums">{questionCount}</span>
            </div>
          </section>

          <Start aura="sky" icon="cards" title="Flash Cards" note="See a word, recall it, turn it over" onClick={() => setView("flashcard")} />
          <Start aura="orchid" icon="quiz" title="Start Quiz" note={`${questionCount} questions, four answers each`} onClick={() => setView("quiz")} />

          <div className="grid grid-cols-2 gap-2.5 lg:col-span-8 lg:grid-cols-4">
            <Stat aura="sage" name="Mastered" value={progressStats.mastered} />
            <Stat aura="sky" name="Learned" value={progressStats.learned} />
            <Stat aura="clay" name="Learning" value={progressStats.learning} />
            <Stat aura="orchid" name="New" value={progressStats.newWords} />
          </div>

          <section className="card panel lg:col-span-8">
            <div className="panel-head"><h2>Words you will meet</h2></div>
            <ul className="words-list scrolls">
              {sample.map((w, i) => (
                <li key={i}>
                  <span lang="ml" className="min-w-0 text-[14px] leading-snug text-[var(--muted)]">{w.malayalam}</span>
                  <span lang="ar" className="arabic shrink-0 text-[24px] leading-[1.8]">{w.arabic}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex min-h-0 flex-col gap-2.5 lg:col-span-4">
            <section className="card flex min-h-0 flex-1 flex-col p-5 lg:overflow-y-auto">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="section-title">Surahs Mastered</h2>
                  <div className="flex items-center justify-between gap-2">
                  <p className="mt-1 text-[14px] text-[var(--muted)] tabular-nums">{overallMastered}/{overallTotal} words mastered</p>
                  <button type="button" className="chip mt-1" onClick={() => setView("mastery")}>See every surah</button>
                  </div>
                </div>
                <DotNumber text={`${masteredCount}`} height={28} />
              </div>
              {surahMastery.length > 0 && (
                <Ruler
                  className="mt-auto"
                  label="Words known in each surah"
                  heights={surahMastery.map((s) => 0.1 + 0.9 * Math.sqrt(s.total / Math.max(...surahMastery.map((x) => x.total), 1)))}
                  fill={(i) => share(surahMastery[i].mastered + surahMastery[i].learned, surahMastery[i].total)}
                  colour={() => "var(--mid)"}
                  text={(i) => `${surahMastery[i].englishName}, ${surahMastery[i].total} words`}
                  onPick={(i) => setScope({ type: "surah", value: i + 1 })}
                />
              )}
            </section>
            <section className="card !rounded-[24px] px-4 py-2.5">
              {user ? (
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{user.email}</span>
                    <span className="block text-[13px] text-[var(--muted)]">Progress synced to cloud</span>
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const supabase = createClient();
                      await supabase.auth.signOut();
                      setUser(null);
                    }}
                    className="chip"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setShowAuth(true)} className="flex w-full cursor-pointer items-center gap-3 text-left text-[14px] font-semibold">
                  <Qalam name="you" size={21} />
                  <span className="flex-1 py-1.5">Sign in to sync progress</span>
                  <Qalam name="chevronRight" size={18} />
                </button>
              )}
            </section>
          </div>
        </div>

        <AuthModal open={showAuth} onClose={() => setShowAuth(false)} onAuth={(u) => setUser(u)} />
      </Screen>
    </>
  );
}

function Start({ aura, icon, title, note, onClick }: { aura: AuraName; icon: QalamName; title: string; note: string; onClick: () => void }) {
  return (
    <AuraCard aura={aura} onClick={onClick} radius={32} className="min-h-40 w-full p-5 text-left lg:col-span-4">
      <span className="flex h-full flex-col justify-between gap-8">
        <Bead icon={icon} size={52} />
        <span>
          <span className="block text-[clamp(24px,2.2vw,34px)] leading-none font-bold tracking-[-0.035em]">{title}</span>
          <span className="mt-2 block text-[15px]">{note}</span>
        </span>
      </span>
    </AuraCard>
  );
}

function Stat({ aura, name, value }: { aura: AuraName; name: string; value: number }) {
  return (
    <AuraCard aura={aura} core={{ at: [0.5, 0.64], share: [0.6, 0.22] }} radius={28} className="h-24">
      <span className="absolute top-3 left-4 text-[13px] font-semibold">{name}</span>
      <span className="absolute top-[64%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-white">
        <DotNumber text={`${value}`} height={24} />
      </span>
    </AuraCard>
  );
}

function Key({ colour, text }: { colour: string; text: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-2 w-2 rotate-45" style={{ background: colour }} />
      {text}
    </span>
  );
}
