"use client";

import { useState, useEffect } from "react";
import Qalam from "@/components/glass/Qalam";
import { IconButton } from "@/components/glass/kit";

const SHORTCUTS: { does: string; keys: [id: string, face: string][] }[] = [
  { does: "Play / Pause", keys: [["space", "Space"]] },
  { does: "Arabic Ayah", keys: [["w", "W"], ["s", "S"]] },
  { does: "Malayalam Ayah", keys: [["arrowup", "↑"], ["arrowdown", "↓"]] },
  { does: "Repeat Switch", keys: [["r", "R"]] },
  { does: "Playback Speed", keys: [["p", "P"]] },
  { does: "Switch Voice", keys: [["e", "E"]] },
  { does: "Turn Page", keys: [["arrowleft", "←"], ["arrowright", "→"]] },
  { does: "Fill the Window", keys: [["f", "F"]] },
];

interface ShortcutLegendProps {
  audioVisible?: boolean;
  /** Among the tools beside the mushaf, where it opens only when asked for. */
  docked?: boolean;
}

export default function ShortcutLegend({ audioVisible = true, docked = false }: ShortcutLegendProps) {
  const [isOpen, setIsOpen] = useState(!docked);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [bottomOffset, setBottomOffset] = useState(audioVisible ? 106 : 64);

  useEffect(() => {
    if (docked) return;
    const updateOffset = () => {
      if (audioVisible) {
        const playerEl = document.querySelector(".mobile-player") || document.querySelector(".audio-player");
        if (playerEl) {
          const rect = playerEl.getBoundingClientRect();
          if (rect.height > 0) {
            setBottomOffset(Math.round(rect.height + 16));
            return;
          }
        }
        setBottomOffset(106);
      } else {
        const bottomBar = document.querySelector(".bottom-bar");
        if (bottomBar) {
          const rect = bottomBar.getBoundingClientRect();
          if (rect.height > 0) {
            setBottomOffset(Math.round(rect.height + 16));
            return;
          }
        }
        setBottomOffset(64);
      }
    };

    updateOffset();
    const timer = setTimeout(updateOffset, 150);

    const playerEl = document.querySelector(".mobile-player");
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && playerEl) {
      ro = new ResizeObserver(() => updateOffset());
      ro.observe(playerEl);
    }

    window.addEventListener("resize", updateOffset);
    return () => {
      clearTimeout(timer);
      if (ro) ro.disconnect();
      window.removeEventListener("resize", updateOffset);
    };
  }, [audioVisible, docked]);

  useEffect(() => {
    if (docked) return;
    try {
      if (localStorage.getItem("quran-shortcut-legend-open") === "false") setIsOpen(false);
    } catch {}
  }, [docked]);

  const handleToggle = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (docked) return next;
      try {
        localStorage.setItem("quran-shortcut-legend-open", String(next));
      } catch {}
      return next;
    });
  };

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

      let keyId: string | null = null;
      if (e.code === "Space") keyId = "space";
      else if (e.key === "ArrowUp") keyId = "arrowup";
      else if (e.key === "ArrowDown") keyId = "arrowdown";
      else if (e.key === "ArrowLeft") keyId = "arrowleft";
      else if (e.key === "ArrowRight") keyId = "arrowright";
      else if (e.key.toLowerCase() === "w") keyId = "w";
      else if (e.key.toLowerCase() === "s") keyId = "s";
      else if (e.key.toLowerCase() === "r") keyId = "r";
      else if (e.key.toLowerCase() === "p") keyId = "p";
      else if (e.key.toLowerCase() === "e") keyId = "e";
      else if (e.key.toLowerCase() === "f") keyId = "f";

      if (keyId) {
        setActiveKey(keyId);
        const timer = setTimeout(() => setActiveKey(null), 200);
        return () => clearTimeout(timer);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <aside
      aria-label="Keyboard Shortcuts Legend"
      className={docked ? "contents" : "fixed left-3 z-20 hidden select-none md:block lg:hidden"}
      style={docked ? undefined : { bottom: `${bottomOffset}px` }}
    >
      {docked && <IconButton icon="keyboard" label="Keyboard shortcuts" aria-expanded={isOpen} className={isOpen ? "on" : ""} onClick={handleToggle} />}
      {isOpen ? (
        <div className={`glass w-58 rounded-[26px] p-3.5 text-[13px] ${docked ? "docked-keys" : ""}`}>
          <div className="mb-2 flex items-center gap-2 pl-1 font-semibold">
            <Qalam name="keyboard" size={19} />
            <span className="flex-1">Shortcuts</span>
            <IconButton icon="chevronDown" size={17} className="!h-7 !w-7" label="Minimize shortcuts legend" onClick={handleToggle} />
          </div>
          <dl className="space-y-1.5 pl-1">
            {SHORTCUTS.filter((s) => docked || s.keys[0][0] !== "f").map(({ does, keys }) => (
              <div key={does} className="flex items-center justify-between gap-2">
                <dt className="text-[var(--muted)]">{does}</dt>
                <dd className="flex gap-1">
                  {keys.map(([id, face]) => (
                    <kbd key={id} className={`key ${activeKey === id ? "pressed" : ""}`}>{face}</kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : docked ? null : (
        <button
          type="button"
          onClick={handleToggle}
          className="glass springy flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-[13px] font-semibold"
          title="Show keyboard shortcuts"
          aria-label="Show keyboard shortcuts"
        >
          <Qalam name="keyboard" size={19} />
          Shortcuts
        </button>
      )}
    </aside>
  );
}
