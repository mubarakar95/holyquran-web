"use client";

import { useState, useEffect, useCallback } from "react";
import {
  loadVocabulary,
  loadVersePageMap,
  filterByScope,
  type VocabularyWord,
  type ScopeType,
} from "@/lib/vocabulary";
import {
  getWordProgress,
  setWordProgress,
  getAllProgress,
  getRepetitionList,
  removeFromRepetitionList,
  type WordProgress,
} from "@/lib/vocabulary-progress";

import AuraCard from "@/components/glass/AuraCard";
import Burst from "@/components/glass/Burst";
import DotNumber from "@/components/glass/DotNumber";
import Problem from "@/components/glass/Problem";
import Qalam from "@/components/glass/Qalam";
import Screen from "@/components/glass/Screen";
import { LitButton, Meter, Spinner } from "@/components/glass/kit";

interface FlashCardGameProps {
  scopeType: ScopeType;
  scopeValue: number;
  onBack: () => void;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function FlashCardGame({ scopeType, scopeValue, onBack }: FlashCardGameProps) {
  const [queue, setQueue] = useState<VocabularyWord[]>([]);
  const [current, setCurrent] = useState<VocabularyWord | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [stats, setStats] = useState({ known: 0, learning: 0, total: 0 });
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    Promise.all([loadVocabulary(), loadVersePageMap()]).then(([vocab, vpm]) => {
      const filtered = filterByScope(vocab.words, scopeType, scopeValue, vpm);

      // Prioritize repetition list words (failed in quiz)
      const repetition = getRepetitionList();
      const repWords = filtered.filter((w) => repetition.includes(w.arabic));
      const otherWords = filtered.filter((w) => !repetition.includes(w.arabic));

      // Within non-repetition: new > learning > learned, skip mastered
      const allProgress = getAllProgress();
      const grouped: VocabularyWord[][] = [[], [], []];
      const shuffledOthers = shuffle(otherWords);
      for (const w of shuffledOthers) {
        const p = allProgress[w.arabic];
        if (p && p.status === "mastered") continue;
        const idx = !p ? 0 : p.status === "learning" ? 1 : 2;
        grouped[idx].push(w);
      }
      const sortedOthers = [...grouped[0], ...grouped[1], ...grouped[2]];

      // Repetition words first, then prioritized other words
      const session = [...shuffle(repWords), ...sortedOthers].slice(0, 50);

      if (session.length === 0) {
        setLoadError(`No vocabulary found${scopeValue > 0 ? ` for ${scopeType} ${scopeValue}` : ""}`);
      }

      setQueue(session);
      setStats({ known: 0, learning: 0, total: session.length });
      setLoading(false);
    });
  }, [scopeType, scopeValue]);

  useEffect(() => {
    if (queue.length > 0 && !current) {
      setCurrent(queue[0]);
      setFlipped(false);
    } else if (queue.length === 0 && current === null && !loading) {
      setDone(true);
    }
  }, [queue, current, loading]);

  const handleAnswer = useCallback(
    (known: boolean) => {
      if (!current) return;

      const progress = getWordProgress(current.arabic);
      const now = Date.now();
      const newProgress: WordProgress = {
        status: known ? "learned" : "learning",
        correct: known ? progress.correct + 1 : 0,
        wrong: known ? progress.wrong : progress.wrong + 1,
        lastReviewed: now,
      };
      setWordProgress(current.arabic, newProgress);

      // Remove from repetition list if answered correctly
      if (known) {
        removeFromRepetitionList(current.arabic);
      }

      setStats((s) => ({
        ...s,
        known: known ? s.known + 1 : s.known,
        learning: known ? s.learning : s.learning + 1,
      }));

      const remaining = queue.slice(1);
      setQueue(remaining);
      setCurrent(remaining[0] || null);
      setFlipped(false);
    },
    [current, queue]
  );

  if (loading || (!current && !done && !loadError)) {
    return (
      <Screen title="Flash Cards" aura="sky" onBack={onBack}>
        <p className="flex justify-center py-24"><Spinner label="Loading vocabulary" /></p>
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen title="Flash Cards" aura="sky" onBack={onBack}>
        <Problem icon="info" text={loadError}>
          <LitButton icon="arrowLeft" onClick={onBack}>Back</LitButton>
        </Problem>
      </Screen>
    );
  }

  if (done || !current) {
    return (
      <Screen title="Flash Cards" aura="sage" onBack={onBack}>
        <AuraCard aura="sage" core={{ at: [0.5, 0.42], share: [0.52, 0.2] }} radius={36} className="rise h-80 text-center">
          <span className="absolute top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-white">
            <DotNumber text={`${stats.known}/${stats.total}`} height={36} />
          </span>
          <h2 className="title absolute inset-x-0 bottom-14">Session Complete!</h2>
          <p className="absolute inset-x-0 bottom-7 text-[14px]">
            Known: {stats.known} · Still learning: {stats.learning}
          </p>
          <Burst />
        </AuraCard>
        <LitButton aura="sage" icon="check" className="mt-4 w-full" onClick={onBack}>Back</LitButton>
      </Screen>
    );
  }

  const progress = getWordProgress(current.arabic);
  const reviewed = stats.total - queue.length;

  return (
    <Screen
      title="Flash Cards"
      aura="sky"
      onBack={onBack}
      actions={<span className="pr-3 text-[14px] font-semibold">{reviewed}/{stats.total}</span>}
    >
      <Meter className="mb-5" parts={[{ share: reviewed / stats.total, colour: "linear-gradient(90deg, var(--mid), var(--glow))" }]} />

      {/* Each word is a new card, so that none is seen turning back over with the next one's answer. */}
      <div key={current.arabic} className="rise lg:h-0 lg:min-h-[260px] lg:flex-1">
        <button type="button" className="flip" aria-pressed={flipped} onClick={() => setFlipped(!flipped)}>
          <span aria-hidden={flipped}>
            <AuraCard aura="sky" core={{ inset: 34 }} radius={36}>
              <span className="flex h-full flex-col items-center justify-center gap-3 px-14 text-center text-white">
                {current.wordCount > 1 && (
                  <span className="rounded-full bg-white/20 px-3 py-1 text-[12px] font-semibold">{current.wordCount} words</span>
                )}
                <span className="arabic line-clamp-2 text-[34px] leading-[1.9] lg:text-[64px]">{current.arabic}</span>
                <span className="text-[13px] opacity-80">
                  {progress.status === "learned"
                    ? "Learned"
                    : progress.correct > 0
                      ? `Review (${progress.correct}× correct)`
                      : "Tap to reveal"}
                </span>
              </span>
            </AuraCard>
          </span>
          <span aria-hidden={!flipped}>
            <AuraCard aura="sage" core={{ inset: 34 }} radius={36}>
              <span className="flex h-full flex-col items-center justify-center gap-2 px-14 text-center text-white">
                <span className="line-clamp-3 text-[24px] leading-snug font-semibold lg:text-[40px]">{current.malayalam}</span>
                <span className="arabic text-[20px] leading-loose lg:text-[32px]">{current.arabic}</span>
                <span className="text-[13px] opacity-80">Appears {current.count}× in Quran</span>
              </span>
            </AuraCard>
          </span>
        </button>
      </div>

      <div className="mt-5 flex min-h-[52px] items-center gap-2">
        {flipped ? (
          <>
            <button type="button" onClick={() => handleAnswer(false)} className="chip !min-h-12 flex-1 !text-[15px]">
              <Qalam name="replay" size={19} nuqta="var(--rose)" />
              Still Learning
            </button>
            <LitButton aura="sage" icon="check" className="flex-1" onClick={() => handleAnswer(true)}>I Know This</LitButton>
          </>
        ) : (
          <p className="w-full text-center text-[14px] text-[var(--muted)]">Tap the card to flip</p>
        )}
      </div>
    </Screen>
  );
}
