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
  getAllProgress,
  getWordProgress,
  setWordProgress,
  addToRepetitionList,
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

interface QuizModeProps {
  scopeType: ScopeType;
  scopeValue: number;
  questionCount: number;
  onBack: () => void;
}

interface QuizQuestion {
  word: VocabularyWord;
  options: string[];
  correctIndex: number;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function prioritizeForQuiz(words: VocabularyWord[]): VocabularyWord[] {
  const progress = getAllProgress();
  // Quiz priority: learned (candidates for mastery) > new > skip mastered/learning
  const learned: VocabularyWord[] = [];
  const newWords: VocabularyWord[] = [];
  const shuffled = shuffle(words);
  for (const w of shuffled) {
    const p = progress[w.arabic];
    if (!p || p.status === "new") {
      newWords.push(w);
    } else if (p.status === "learned") {
      learned.push(w);
    }
    // Skip "learning" and "mastered" words
  }
  return [...learned, ...newWords];
}

function generateQuestions(words: VocabularyWord[], count: number): QuizQuestion[] {
  const prioritized = prioritizeForQuiz(words);
  const selected = prioritized.slice(0, count);
  return selected.map((word) => {
    const otherWords = words.filter((w) => w.malayalam !== word.malayalam);
    const distractors = shuffle(otherWords).slice(0, 3).map((w) => w.malayalam);
    const options = shuffle([word.malayalam, ...distractors]);
    return { word, options, correctIndex: options.indexOf(word.malayalam) };
  });
}

export default function QuizMode({ scopeType, scopeValue, questionCount, onBack }: QuizModeProps) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [allWords, setAllWords] = useState<VocabularyWord[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([loadVocabulary(), loadVersePageMap()]).then(([vocab, vpm]) => {
      const filtered = filterByScope(vocab.words, scopeType, scopeValue, vpm);
      // Prioritize less common words
      const sorted = [...filtered].sort((a, b) => a.count - b.count);
      setAllWords(sorted);
      const qs = generateQuestions(sorted, questionCount);
      setQuestions(qs);
      setLoading(false);
    });
  }, [scopeType, scopeValue, questionCount]);

  const handleSelect = useCallback(
    (optionIndex: number) => {
      if (selected !== null) return;
      setSelected(optionIndex);
      const word = questions[currentIdx].word;
      if (optionIndex === questions[currentIdx].correctIndex) {
        setScore((s) => s + 1);
        // Mark word as mastered on correct answer
        const progress = getWordProgress(word.arabic);
        setWordProgress(word.arabic, {
          status: "mastered",
          correct: progress.correct + 1,
          wrong: progress.wrong,
          lastReviewed: Date.now(),
        });
        removeFromRepetitionList(word.arabic);
      } else {
        addToRepetitionList(word.arabic);
      }
    },
    [selected, currentIdx, questions]
  );

  const handleNext = useCallback(() => {
    if (currentIdx + 1 >= questions.length) {
      setDone(true);
    } else {
      setCurrentIdx((i) => i + 1);
      setSelected(null);
    }
  }, [currentIdx, questions.length]);

  // Keyboard shortcuts: 1-4 to select answer, auto-advance after 1s
  useEffect(() => {
    if (done || loading || questions.length === 0) return;

    const handler = (e: KeyboardEvent) => {
      if (selected !== null) return;
      const num = parseInt(e.key);
      if (num >= 1 && num <= 4) {
        handleSelect(num - 1);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selected, done, loading, questions.length, handleSelect]);

  // Auto-advance 1 second after answer selected
  useEffect(() => {
    if (selected === null) return;
    const timer = setTimeout(handleNext, 1000);
    return () => clearTimeout(timer);
  }, [selected, handleNext]);

  if (loading) {
    return (
      <Screen title="Quiz" aura="sky" onBack={onBack}>
        <p className="flex justify-center py-24"><Spinner label="Loading quiz" /></p>
      </Screen>
    );
  }

  if (done) {
    const pct = Math.round((score / questions.length) * 100);
    const aura = pct >= 50 ? "sage" : "clay";
    return (
      <Screen title="Quiz" aura={aura} onBack={onBack}>
        <AuraCard aura={aura} core={{ at: [0.5, 0.42], share: [0.52, 0.2] }} radius={36} className="rise h-80 text-center">
          <span className="absolute top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-white">
            <DotNumber text={`${score}/${questions.length}`} height={36} />
          </span>
          <h2 className="title absolute inset-x-0 bottom-14">Quiz Complete!</h2>
          <p className="absolute inset-x-0 bottom-7 text-[14px]">{pct}% correct</p>
          {pct >= 50 && <Burst />}
        </AuraCard>
        <div className="mt-4 flex items-center gap-2">
          <button type="button" onClick={onBack} className="chip !min-h-12 !px-6 !text-[15px]">Back</button>
          <LitButton
            aura={aura}
            icon="replay"
            className="flex-1"
            onClick={() => {
              setQuestions(generateQuestions(allWords, questionCount));
              setCurrentIdx(0);
              setSelected(null);
              setScore(0);
              setDone(false);
            }}
          >
            Try Again
          </LitButton>
        </div>
      </Screen>
    );
  }

  if (questions.length === 0) {
    return (
      <Screen title="Quiz" aura="sky" onBack={onBack}>
        <Problem icon="info" text="Not enough words for a quiz" />
      </Screen>
    );
  }

  const q = questions[currentIdx];

  return (
    <Screen
      title="Quiz"
      aura="sky"
      onBack={onBack}
      actions={
        <span className="pr-3 text-[14px] font-semibold">
          {currentIdx + 1}/{questions.length} <span className="ml-1 font-normal text-[var(--muted)]">Score: {score}</span>
        </span>
      }
    >
      <Meter
        className="mb-4"
        parts={[{ share: (currentIdx + 1) / questions.length, colour: "linear-gradient(90deg, var(--mid), var(--glow))" }]}
      />

      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-2">
      <AuraCard aura="sky" core={{ inset: 34 }} radius={36} className="h-52 lg:h-full lg:min-h-[320px]">
        <div key={currentIdx} className="flex h-full animate-[appear_0.4s] flex-col items-center justify-center gap-1 px-12 text-center text-white">
          <p className="text-[13px] opacity-80">What does this mean in Malayalam?</p>
          <p className="arabic text-[34px] leading-[1.9] lg:text-[52px]">{q.word.arabic}</p>
          {q.word.wordCount > 1 && <p className="text-[12px] opacity-80">({q.word.wordCount} words)</p>}
        </div>
      </AuraCard>

      <div key={currentIdx} className="grid gap-2">
        {q.options.map((opt, i) => {
          const right = selected !== null && i === q.correctIndex;
          const wrong = i === selected && !right;
          return (
            <button
              type="button"
              key={i}
              onClick={() => handleSelect(i)}
              disabled={selected !== null}
              style={{ "--i": i } as React.CSSProperties}
              className={`card answer rise ${right ? "right" : wrong ? "wrong" : selected !== null ? "opacity-50" : "springy"}`}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--track)] text-[14px] font-semibold tabular-nums">
                {i + 1}
              </span>
              <span className="flex-1">{opt}</span>
              {(right || wrong) && (
                <span className="flex items-center" role="img" aria-label={right ? "Correct" : "Wrong"}>
                  <Qalam name={right ? "check" : "close"} size={22} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      </div>

      <p className={`mt-4 text-center text-[13px] text-[var(--muted)] max-md:hidden ${selected === null ? "" : "invisible"}`}>
        Press 1–4 to answer
      </p>
    </Screen>
  );
}
