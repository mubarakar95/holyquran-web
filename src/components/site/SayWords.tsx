"use client";

import { useEffect, useRef } from "react";
import { isOpen, useTake } from "@/lib/take";
import { inMushafOf, sayWords, useSaid } from "@/lib/word-audio";

const ARABIC = ":is(.ayah-arabic [data-copy], .ayah-large[data-copy])";
type Spot = { ayah: string; word: number; range: Range };

/** The word of an ayah that is at a point in the window. */
function wordAt(x: number, y: number, on: EventTarget | null): Spot | null {
  const box = (on as Element | null)?.closest?.(ARABIC);
  const ayah = box?.closest<HTMLElement>("[data-ayah]")?.dataset.ayah;
  if (!box || !ayah) return null;
  const caret = document.caretPositionFromPoint?.(x, y);
  const old = caret ? null : document.caretRangeFromPoint?.(x, y);
  const text = caret?.offsetNode ?? old?.startContainer;
  const offset = caret?.offset ?? old?.startOffset ?? 0;
  if (!(text instanceof Text) || !box.contains(text)) return null;
  let word = 0;
  for (const m of text.data.matchAll(/\S+/g)) {
    word++;
    if (offset > m.index + m[0].length) continue;
    const range = document.createRange();
    range.setStart(text, m.index);
    range.setEnd(text, m.index + m[0].length);
    // Beside a line there is a nearest word too, but it was not pressed.
    const inside = [...range.getClientRects()].some((r) => x >= r.left - 3 && x <= r.right + 3 && y >= r.top && y <= r.bottom);
    return inside ? { ayah, word, range } : null;
  }
  return null;
}

/** Lets each word of an ayah be pressed and heard. The text stays one run, so that it is shaped, copied and searched as it was. */
export default function SayWords() {
  const quiet = isOpen(useTake());
  const said = useSaid();
  const pressed = useRef<Range | null>(null);

  useEffect(() => {
    if (quiet) return;
    const light = (name: string, range: Range | null) => {
      if (!("highlights" in CSS)) return;
      if (range) CSS.highlights.set(name, new Highlight(range));
      else CSS.highlights.delete(name);
    };
    const press = (e: MouseEvent) => {
      // What was dragged over is being selected.
      if (e.button || !getSelection()?.isCollapsed) return;
      const spot = wordAt(e.clientX, e.clientY, e.target);
      if (!spot) return;
      pressed.current = spot.range;
      sayWords(spot.ayah, inMushafOf(spot.ayah, spot.word));
      light("word-said", spot.range);
    };
    let frame = 0;
    const over = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => light("word-near", e.buttons ? null : (wordAt(e.clientX, e.clientY, e.target)?.range ?? null)));
    };
    document.addEventListener("click", press);
    document.addEventListener("pointermove", over, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      light("word-near", null);
      document.removeEventListener("click", press);
      document.removeEventListener("pointermove", over);
    };
  }, [quiet]);

  useEffect(() => {
    if (!said && "highlights" in CSS) CSS.highlights.delete("word-said");
  }, [said]);
  return null;
}
