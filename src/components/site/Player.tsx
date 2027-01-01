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
import { globalAyah, SURAHS } from "@/lib/surahs";
import { RECITERS, type Reciter } from "@/lib/types";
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

  useEffect(() => {
    try {
      const saved = RECITERS.find((r) => r.id === localStorage.getItem("quran-reciter"));
      // The server cannot know it.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setReciterNow(saved);
    } catch {}
  }, []);

  const load = useCallback((key: string, by: Reciter, start = true, only = false) => {
    const el = audio.current;
    if (!el) return;
    setFailed(false);
    setTime({ at: 0, of: 0 });
    setCurrent(key);
    setAlone(only);
    keepLastRead(key);
    el.src = urlOf(key, by);
    // Asked for at once, while the press that began it still counts.
    if (start) el.play().catch(() => {});
  }, []);

  const toggle = useCallback(
    (key: string) => {
      const el = audio.current;
      if (!el) return;
      // One that was recited alone and has ended begins again, and runs on.
      if (key === current && !failed && !(alone && el.ended)) {
        if (el.paused) el.play().catch(() => {});
        else el.pause();
        return;
      }
      setQueue([...document.querySelectorAll<HTMLElement>("[data-ayah]")].map((e) => e.dataset.ayah!));
      load(key, reciter);
    },
    [current, alone, failed, load, reciter],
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

  const place = current ? queue.indexOf(current) : -1;
  const previous = queue[place - 1];
  const next = place >= 0 ? queue[place + 1] : undefined;

  const close = useCallback(() => {
    audio.current?.pause();
    setCurrent(null);
  }, []);

  useEffect(() => {
    if (audio.current) audio.current.playbackRate = speed;
  }, [speed, current]);

  // The ayah after is fetched ahead, so that the recitation runs on.
  useEffect(() => {
    if (!playing || !next || alone) return;
    const ahead = new Audio();
    ahead.preload = "auto";
    ahead.src = urlOf(next, reciter);
    return () => ahead.removeAttribute("src");
  }, [playing, next, alone, reciter]);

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
    session.metadata = new MediaMetadata({ title: `${SURAHS[+s - 1].name} ${s}:${a}`, artist: reciter.name });
    session.setActionHandler("previoustrack", previous ? () => load(previous, reciter) : null);
    session.setActionHandler("nexttrack", next ? () => load(next, reciter) : null);
    return () => {
      session.setActionHandler("previoustrack", null);
      session.setActionHandler("nexttrack", null);
    };
  }, [current, previous, next, load, reciter]);

  const shared = useMemo(
    () => ({ current, playing, toggle, playOnly, only: alone ? current : null, playSurah, reciter, setReciter, close }),
    [current, playing, toggle, playOnly, alone, playSurah, reciter, setReciter, close],
  );

  const ended = () => {
    if (current) markRead([current]);
    if (repeat && audio.current) {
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
                {failed ? "This recitation could not be loaded." : reciter.name}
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
              {clock(time.at)} / {clock(time.of)}
            </div>
          </div>
          <div className="flex items-center">
            <button
              type="button"
              className="icon-btn text-[12px] font-bold tabular-nums max-sm:hidden"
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
