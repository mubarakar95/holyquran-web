"use client";

import { useEffect, useRef, useState } from "react";
import Qalam from "@/components/glass/Qalam";
import { LitButton, Segments } from "@/components/glass/kit";
import { usePlayer } from "@/components/site/Player";
import { surahIn } from "@/lib/meanings";
import type { LessonAyah } from "@/lib/questions";
import { getAudioUrl } from "@/lib/quran-api";
import { globalAyah } from "@/lib/surahs";
import { useTongue } from "@/lib/tongue";
import { toArabicDigits } from "@/lib/types";

const TIMES = [1, 3, 5, 10];

/** The ayahs of a lesson from the reciter, each as many times as is asked for. */
export default function Listen({ surah, ayahs, onReady }: { surah: number; ayahs: LessonAyah[]; onReady: () => void }) {
  const { reciter } = usePlayer();
  const tongue = useTongue();
  const audio = useRef<HTMLAudioElement>(null);
  const [times, setTimes] = useState(3);
  const [now, setNow] = useState<{ i: number; round: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [meant, setMeant] = useState<{ code: string; texts: string[] } | null>(null);

  useEffect(() => {
    let left = false;
    surahIn(tongue, surah).then((texts) => left || setMeant({ code: tongue.code, texts }), () => {});
    return () => {
      left = true;
    };
  }, [tongue, surah]);

  const play = (i: number, round = 1) => {
    const el = audio.current!;
    setFailed(false);
    setNow({ i, round });
    // The same ayah again is not fetched again.
    if (round > 1) el.currentTime = 0;
    else el.src = getAudioUrl(reciter, surah, ayahs[i].number, globalAyah(surah, ayahs[i].number));
    el.play().catch(() => {});
  };
  const press = () => {
    const el = audio.current!;
    if (playing) el.pause();
    else if (now && !failed && !el.ended) el.play().catch(() => {});
    else play(now && failed ? now.i : 0);
  };
  const ended = () => {
    if (!now) return;
    if (now.round < times) play(now.i, now.round + 1);
    else if (now.i < ayahs.length - 1) play(now.i + 1);
    else setNow(null);
  };

  return (
    <>
      <audio ref={audio} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={ended} onError={() => (setPlaying(false), setFailed(true))} />
      <ol className="card hifz-heard">
        {ayahs.map((a, i) => (
          <li key={a.number}>
            <button type="button" aria-current={now?.i === i || undefined} title="Hear it from here" onClick={() => play(i)}>
              <span lang="ar" dir="rtl" className="arabic">{a.words.join(" ")} <span className="ayah-end">{`\u06dd${toArabicDigits(a.number)}`}</span></span>
              {meant?.code === tongue.code && <span lang={tongue.code} dir={tongue.rtl ? "rtl" : "ltr"}>{meant.texts[a.number - 1]}</span>}
            </button>
          </li>
        ))}
      </ol>
      <div className="hifz-foot">
        <button type="button" className="play-btn springy" aria-label={playing ? "Pause" : "Play"} onClick={press}><Qalam name={playing ? "pause" : "play"} size={23} nuqta="var(--glow)" /></button>
        <p role="status">{failed ? "It could not be loaded. Press play to try again." : now ? <><b>Ayah {ayahs[now.i].number}</b> {times > 1 && `${now.round} of ${times}`}</> : reciter.name}</p>
        <div className="hifz-times"><span>Each ayah</span><Segments label="How many times each ayah is heard" options={TIMES.map((n) => ({ value: n, label: `${n}×` }))} value={times} onChange={setTimes} /></div>
        <LitButton onClick={onReady}>I am ready</LitButton>
      </div>
    </>
  );
}
