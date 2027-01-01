"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import WaveSeek from "@/components/glass/WaveSeek";
import { IconButton } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import { auraOfSurah, auraStyle } from "@/lib/aura";
import { moves } from "@/lib/light";
import { getAudioUrl } from "@/lib/quran-api";
import { keepLastRead } from "@/lib/reading";
import { markRead } from "@/lib/record";
import { inSurahHref } from "@/lib/search";
import { AUDIO_MODES, modeName, setVoices, shortMode, useVoices } from "@/lib/spoken";
import { globalAyah, SURAHS } from "@/lib/surahs";
import { RECITERS, type AudioMode, type Reciter } from "@/lib/types";
import { beforeWord, hush } from "@/lib/word-audio";

const SPEEDS = [1, 1.25, 1.5, 2, 0.75];

interface Player {
  /** The ayah being recited, as "2:255". */
  current: string | null;
  playing: boolean;
  /** Plays an ayah and those after it on the page, or pauses it if it is playing. */
  toggle: (key: string) => void;
  /** Recites an ayah and nothing after it, or pauses it. */
  playOnly: (key: string) => void;
  /** The ayah that is recited by itself, if it is. */
  only: string | null;
  /** Recites a whole surah, whatever is on the page. */
  playSurah: (surah: number) => void;
  reciter: Reciter;
  setReciter: (id: string) => void;
  close: () => void;
}

const PlayerContext = createContext<Player | null>(null);

export function usePlayer(): Player {
  const player = useContext(PlayerContext);
  if (!player) throw new Error("usePlayer is for pages of the site");
  return player;
}

function urlOf(key: string, reciter: Reciter) {
  const [s, a] = key.split(":").map(Number);
  return getAudioUrl(reciter, s, a, globalAyah(s, a));
}

const after = (mode: AudioMode) => AUDIO_MODES[(AUDIO_MODES.indexOf(mode) + 1) % AUDIO_MODES.length];
const clock = (s: number) => `${Math.floor(s / 60)}:${`${Math.floor(s % 60)}`.padStart(2, "0")}`;

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [alone, setAlone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [time, setTime] = useState({ at: 0, of: 0 });
  const [reciter, setReciterNow] = useState(RECITERS[0]);
  const { tongue, spoken, mode } = useVoices();
  /** Which of the two is heard now, the recitation or the meaning. */
  const [part, setPart] = useState<"arabic" | "meaning">("arabic");

  useEffect(() => {
    try {
      const saved = RECITERS.find((r) => r.id === localStorage.getItem("quran-reciter"));
      // The server cannot know it.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setReciterNow(saved);
    } catch {}
  }, []);

  const sourceOf = useCallback(
    (key: string, by: Reciter, which: "arabic" | "meaning") => {
      const [s, a] = key.split(":").map(Number);
      return which === "meaning" && spoken ? spoken.url(s, a) : urlOf(key, by);
    },
    [spoken],
  );

  const load = useCallback((key: string, by: Reciter, start = true, only = false, which: "arabic" | "meaning" = mode === "arabic" ? "arabic" : "meaning") => {
    const el = audio.current;
    if (!el) return;
    setPart(which);
    setFailed(false);
    setTime({ at: 0, of: 0 });
    setCurrent(key);
    setAlone(only);
    keepLastRead(key);
    el.src = sourceOf(key, by, which);
    // Asked for at once, while the press that began it still counts.
    if (start) el.play().catch(() => {});
  }, [mode, sourceOf]);

  // Another voice was chosen, or another language: the ayah begins again in it.
  const voice = mode === "arabic" ? mode : `${mode} ${tongue.code}`;
  const heard = useRef(voice);
  useEffect(() => {
    if (heard.current === voice) return;
    heard.current = voice;
    if (current) load(current, reciter, !audio.current?.paused, alone);
  }, [voice, current, reciter, alone, load]);

  const toggle = useCallback(
    (key: string) => {
      const el = audio.current;
      if (!el) return;
      // One that was recited alone and has ended begins again, and runs on.
      if (key === current && !failed && !(alone && el.ended && !(mode === "both" && part === "meaning"))) {
        if (el.paused) el.play().catch(() => {});
        else el.pause();
        return;
      }
      setQueue([...document.querySelectorAll<HTMLElement>("[data-ayah]")].map((e) => e.dataset.ayah!));
      load(key, reciter);
    },
    [current, alone, failed, load, reciter, mode, part],
  );

  const playOnly = useCallback(
    (key: string) => {
      const el = audio.current;
      if (!el) return;
      if (key === current && alone && !failed && !el.ended) return toggle(key);
      setQueue([...document.querySelectorAll<HTMLElement>("[data-ayah]")].map((e) => e.dataset.ayah!));
      load(key, reciter, true, true);
    },
    [current, alone, failed, load, reciter, toggle],
  );

  // A word that is said by itself is heard by itself.
  useEffect(() => beforeWord(() => audio.current?.pause()), []);

  const playSurah = useCallback(
    (surah: number) => {
      setQueue(Array.from({ length: SURAHS[surah - 1].ayahs }, (_, i) => `${surah}:${i + 1}`));
      load(`${surah}:1`, reciter);
    },
    [load, reciter],
  );

  const setReciter = useCallback(
    (id: string) => {
      const next = RECITERS.find((r) => r.id === id);
      if (!next) return;
      setReciterNow(next);
      try {
        localStorage.setItem("quran-reciter", id);
      } catch {}
      if (current) load(current, next, !audio.current?.paused, alone);
    },
    [current, alone, load],
  );

  const speaker = part === "meaning" && spoken ? spoken.reader : reciter.name;
  const place = current ? queue.indexOf(current) : -1;
  const previous = queue[place - 1];
  const next = place >= 0 ? queue[place + 1] : undefined;

  const close = useCallback(() => {
    audio.current?.pause();
    setCurrent(null);
  }, []);

  useEffect(() => {
    // Kept as the usual speed too, or it would be lost with each recording that is loaded.
    if (audio.current) audio.current.defaultPlaybackRate = audio.current.playbackRate = speed;
  }, [speed]);

  // What comes after is fetched ahead, so that the recitation runs on.
  const then = mode === "both" && part === "meaning" ? current : alone ? undefined : next;
  const thenPart = then === current ? "arabic" : mode === "arabic" ? "arabic" : "meaning";
  useEffect(() => {
    if (!playing || !then) return;
    const ahead = new Audio();
    ahead.preload = "auto";
    ahead.src = sourceOf(then, reciter, thenPart);
    return () => ahead.removeAttribute("src");
  }, [playing, then, thenPart, reciter, sourceOf]);

  // Follows the recitation down the page.
  useEffect(() => {
    if (!current) return;
    const el = document.querySelector(`[data-ayah="${current}"]`);
    if (!el) return;
    const { top, bottom } = el.getBoundingClientRect();
    const pane = el.closest(".main-scroll")?.getBoundingClientRect();
    const from = Math.max(70, pane?.top ?? 0);
    const to = Math.min(innerHeight - 110, pane?.bottom ?? innerHeight);
    if (top < from || bottom > to) {
      el.scrollIntoView({ block: bottom - top > to - from ? "start" : "center", behavior: moves() ? "smooth" : "auto" });
    }
  }, [current]);

  // The keys of a keyboard or headset, and the lock screen of a phone.
  useEffect(() => {
    if (!("mediaSession" in navigator) || !current) return;
    const session = navigator.mediaSession;
    const [s, a] = current.split(":");
    session.metadata = new MediaMetadata({ title: `${SURAHS[+s - 1].name} ${s}:${a}`, artist: speaker });
    session.setActionHandler("previoustrack", previous ? () => load(previous, reciter) : null);
    session.setActionHandler("nexttrack", next ? () => load(next, reciter) : null);
    return () => {
      session.setActionHandler("previoustrack", null);
      session.setActionHandler("nexttrack", null);
    };
  }, [current, previous, next, load, reciter, speaker]);

  const shared = useMemo(
    () => ({ current, playing, toggle, playOnly, only: alone ? current : null, playSurah, reciter, setReciter, close }),
    [current, playing, toggle, playOnly, alone, playSurah, reciter, setReciter, close],
  );

  /** The Arabic of an ayah, once its meaning was heard. */
  const nowArabic = () => mode === "both" && part === "meaning" && !!current && (load(current, reciter, true, alone, "arabic"), true);

  const ended = () => {
    if (nowArabic()) return;
    if (current) markRead([current]);
    if (repeat && current && mode === "both") load(current, reciter, true, alone);
    else if (repeat && audio.current) {
      audio.current.currentTime = 0;
      audio.current.play().catch(() => {});
    } else if (next && !alone) load(next, reciter);
    else setPlaying(false);
  };

  return (
    <PlayerContext value={shared}>
      {children}
      <audio
        ref={audio}
        preload="auto"
        onPlay={() => {
          hush();
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onEnded={ended}
        onError={() => {
          // Without its meaning, an ayah is still recited.
          if (nowArabic()) return;
          setFailed(true);
          setPlaying(false);
        }}
        onTimeUpdate={(e) => setTime({ at: e.currentTarget.currentTime, of: e.currentTarget.duration || 0 })}
      />
      {current && (
        <section aria-label="Recitation" className="site-player glass" style={auraStyle(auraOfSurah(+current.split(":")[0]))}>
          {/* The rows are drawn on the server, so the one being read is lit from here. */}
          <style>{`[data-ayah="${current}"]{--lit:1}`}</style>
          <div className="flex items-center">
            <IconButton icon="previous" label="Previous ayah" disabled={!previous} onClick={() => load(previous, reciter)} />
            <button type="button" className="play-btn springy" aria-label={playing ? "Pause" : "Play"} onClick={() => toggle(current)}>
              <Qalam name={playing ? "pause" : "play"} size={23} nuqta="var(--glow)" />
            </button>
            <IconButton icon="next" label="Next ayah" disabled={!next} onClick={() => next && load(next, reciter)} />
          </div>
          <div className="player-middle">
            <p className="player-now">
              <Link href={inSurahHref(current)} className="shrink-0 font-bold tabular-nums">
                {SURAHS[+current.split(":")[0] - 1].name} {current}
              </Link>
              <span className="truncate text-[12px] text-[var(--muted)]" role={failed ? "alert" : undefined}>
                {failed ? (part === "meaning" ? "This recording could not be loaded." : "This recitation could not be loaded.") : speaker}
              </span>
            </p>
            <div className="player-seek">
              <WaveSeek
                label="Seek"
                value={time.at}
                max={time.of}
                step={0.01}
                playing={playing}
                audio={() => audio.current}
                onChange={(e) => {
                  if (audio.current) audio.current.currentTime = +e.target.value;
                }}
              />
              <span>{clock(time.at)} / {clock(time.of)}</span>
            </div>
          </div>
          <div className="flex items-center">
            {spoken && (
              <button
                type="button"
                className="chip voices"
                aria-label={`Heard: ${modeName(mode, tongue.english)}`}
                title={`Heard: ${modeName(mode, tongue.english)}`}
                onClick={() => setVoices(after(mode))}
              >
                {shortMode(mode, tongue.code)}
              </button>
            )}
            <button
              type="button"
              className="icon-btn text-[12px] font-bold tabular-nums"
              aria-label={`Speed: ${speed}x`}
              title="Speed"
              onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
            >
              {speed}x
            </button>
            <IconButton
              icon={repeat ? "repeatOne" : "repeat"}
              label={repeat ? "Repeating this ayah" : "Repeat this ayah"}
              aria-pressed={repeat}
              className={repeat ? "on" : ""}
              onClick={() => setRepeat(!repeat)}
            />
            <IconButton icon="close" size={19} label="Close player" onClick={close} />
          </div>
        </section>
      )}
    </PlayerContext>
  );
}
