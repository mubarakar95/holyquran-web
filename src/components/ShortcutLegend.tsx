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

/** The keys of the mushaf, among its tools, where they open only when asked for. */
export default function ShortcutLegend() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const handleToggle = () => setIsOpen(!isOpen);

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
    <>
      <IconButton icon="keyboard" label="Keyboard shortcuts" aria-expanded={isOpen} className={`for-keys ${isOpen ? "on" : ""}`} onClick={handleToggle} />
      {isOpen && (
        <section aria-label="Keyboard shortcuts" className="glass docked-keys w-58 rounded-[26px] p-3.5 text-[13px]">
          <div className="mb-2 flex items-center gap-2 pl-1 font-semibold">
            <Qalam name="keyboard" size={19} />
            <span className="flex-1">Shortcuts</span>
            <IconButton icon="chevronDown" size={17} className="!h-7 !w-7" label="Minimize shortcuts legend" onClick={handleToggle} />
          </div>
          <dl className="space-y-1.5 pl-1">
            {SHORTCUTS.map(({ does, keys }) => (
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
        </section>
      )}
    </>
  );
}
