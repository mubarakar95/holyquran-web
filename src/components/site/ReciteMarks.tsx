"use client";

import { useEffect, useRef } from "react";
import { moves } from "@/lib/light";
import { isWord } from "@/lib/slips";
import { after, isOpen, loudness, nameOf, useHidden, useTake, type Take } from "@/lib/take";
import type { Word } from "@/lib/recite";

/** `sound` is the right word, with a slip in how it was said. */
export type Mark = "now" | "said" | "sound" | "wrong" | "missed" | "hidden";
const MARKS: Mark[] = ["hidden", "said", "now", "sound", "missed", "wrong"];

/*
 * Some words that the checker and the mushaf part are one in the text of the
 * other pages, and in one ayah it is the other way round. By ayah: from which
 * word on, and by how many.
 */
const PARTED: Record<string, [number, number]> = { "2:72": [5, 1], "15:7": [2, -1], "27:20": [5, -1], "36:22": [2, -1], "37:164": [2, -1], "41:47": [26, -1] };
function inText({ surah, ayah, word }: Word) {
  const [from, by] = PARTED[`${surah}:${ayah}`] ?? [Infinity, 0];
  return word >= from ? word + by : word;
}

/** What there is to say of a word, if anything. */
export function markOf(word: Word, take: Take, hide: boolean): Mark | undefined {
  const { passage, furthest, current, mistakes } = take;
  if (word.surah !== passage.surah || word.ayah < passage.from || word.ayah > passage.to) return;
  const slips = mistakes.filter((m) => after(word, m.at) >= 0 && after(word, m.to) <= 0);
  const wrong = slips.find((m) => isWord(m.kind)) ?? slips[0];
  if (wrong && !isWord(wrong.kind)) return "sound";
  if (wrong) return wrong.kind === "wrong_word" || wrong.kind === "added_word" ? "wrong" : "missed";
  if (isOpen(take) && current && after(word, current) === 0) return "now";
  if (furthest && after(word, furthest) <= 0) return "said";
  if (hide && isOpen(take)) return "hidden";
}

/** Marks the words on the page as they are recited. The text itself is never touched, only what is painted on it. */
export default function ReciteMarks() {
  const take = useTake();
  const hide = useHidden();

  // In the mushaf each word is an element, and pages come and go.
  useEffect(() => {
    if (!take || take.status === "asking" || take.status === "failed") return;
    const paint = () =>
      document.querySelectorAll<HTMLElement>(".mushaf-word[data-word]").forEach((el) => {
        const [surah, ayah, word] = el.dataset.word!.split(":").map(Number);
        const mark = markOf({ surah, ayah, word }, take, hide);
        if (mark) el.dataset.heard = mark;
        else delete el.dataset.heard;
      });
    paint();
    const book = document.querySelector(".mobile-content");
    if (!book) return;
    const turned = new MutationObserver(paint);
    turned.observe(book, { childList: true, subtree: true });
    return () => turned.disconnect();
  }, [take, hide]);
  useEffect(() => {
    if (!take) document.querySelectorAll<HTMLElement>("[data-heard]").forEach((el) => delete el.dataset.heard);
  }, [take]);

  // Elsewhere an ayah is one run of text, and its words are lit where they stand in it.
  useEffect(() => {
    if (!("highlights" in CSS)) return;
    if (!take || take.status === "asking" || take.status === "failed") return MARKS.forEach((m) => CSS.highlights.delete(`recite-${m}`));
    const lit = Object.fromEntries(MARKS.map((m) => [m, new Highlight()])) as Record<Mark, Highlight>;
    const { surah, from, to } = take.passage;
    for (let ayah = from; ayah <= to; ayah++) {
      const text = textOf(surah, ayah);
      // Past what was reached nothing is marked, unless it is hidden.
      if (!text || (!hide && ayah > (take.furthest?.ayah ?? 0))) continue;
      const spans = wordsIn(text);
      const marks: (Mark | undefined)[] = [];
      // As the checker counts them, which can be one more than there are.
      for (let word = 1; word <= spans.length + 1; word++) {
        const at = inText({ surah, ayah, word });
        const mark = markOf({ surah, ayah, word }, take, hide);
        if (at <= spans.length && mark && MARKS.indexOf(mark) > MARKS.indexOf(marks[at - 1] ?? "hidden")) marks[at - 1] = mark;
        else marks[at - 1] ??= mark;
      }
      if (surah === 2 && ayah === 72) marks[4] = marks[3];
      spans.forEach(([a, b], i) => {
        const mark = marks[i];
        if (!mark) return;
        // Words alike are lit as one, with the space between them.
        const end = marks[i + 1] === mark && spans[i + 1] ? spans[i + 1][0] : b;
        lit[mark].add(new StaticRange({ startContainer: text, startOffset: a, endContainer: text, endOffset: end }));
      });
    }
    MARKS.forEach((m, i) => {
      lit[m].priority = i;
      CSS.highlights.set(`recite-${m}`, lit[m]);
    });
  }, [take, hide]);

  // Follows the voice down the page.
  const current = isOpen(take) ? take!.current : null;
  const place = current && nameOf(current);
  useEffect(() => {
    if (place) follow(place);
  }, [place]);

  return <Light place={place} />;
}

/** The light of the voice. It goes from word to word as they are heard, and is as bright as the voice is loud. */
function Light({ place }: { place: string | null }) {
  const light = useRef<HTMLElement>(null);
  const to = useRef(place);
  useEffect(() => {
    to.current = place;
  }, [place]);
  const on = place !== null;
  useEffect(() => {
    if (!on) return;
    const { style } = light.current!;
    const still = !moves();
    const quiet = loudness.hear((level) => style.setProperty("--level", level.toFixed(2)));
    let [frame, was] = [0, performance.now()];
    let at: number[] | null = null;
    const go = (now: number) => {
      frame = requestAnimationFrame(go);
      const k = still ? 1 : 1 - Math.exp((was - now) / 75);
      was = now;
      const box = to.current && boxOf(to.current);
      if (!box) {
        style.opacity = "0";
        at = null;
        return;
      }
      const next = [box.left, box.top, box.width, box.height];
      // To another line it does not fly over the page, but goes out and is lit there.
      const same = at && Math.abs(at[1] - next[1]) < next[3] * 0.6;
      at = same ? at!.map((v, i) => v + (next[i] - v) * k) : next;
      style.opacity = same ? "1" : "0";
      style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`;
      style.width = `${at[2].toFixed(1)}px`;
      style.height = `${at[3].toFixed(1)}px`;
    };
    frame = requestAnimationFrame(go);
    return () => {
      cancelAnimationFrame(frame);
      quiet();
    };
  }, [on]);
  return on ? <i ref={light} aria-hidden className="recite-light" /> : null;
}

/** Where a word is in the window, if it can be seen. */
function boxOf(name: string): DOMRect | null {
  for (const el of document.querySelectorAll<HTMLElement>(`.mushaf-word[data-word="${name}"]`)) {
    const box = el.getBoundingClientRect();
    if (box.width && box.right > 0 && box.left < innerWidth) return box;
  }
  const range = rangeOf(name);
  const pane = range?.startContainer.parentElement!.closest(".main-scroll")?.getBoundingClientRect();
  const box = range?.getBoundingClientRect();
  return box && (!pane || (box.bottom > pane.top && box.top < pane.bottom)) ? box : null;
}

const textOf = (surah: number, ayah: number) => {
  const node = document.querySelector(`[data-ayah="${surah}:${ayah}"] :is([data-copy][lang="ar"], [lang="ar"] [data-copy])`)?.firstChild;
  return node instanceof Text ? node : null;
};
const wordsIn = (text: Text) => [...text.data.matchAll(/\S+/g)].map((m) => [m.index, m.index + m[0].length] as const);

function rangeOf(name: string) {
  const [surah, ayah, word] = name.split(":").map(Number);
  const text = textOf(surah, ayah);
  if (!text) return null;
  const spans = wordsIn(text);
  const [a, b] = spans[Math.min(inText({ surah, ayah, word }), spans.length) - 1] ?? spans[0];
  const range = document.createRange();
  range.setStart(text, a);
  range.setEnd(text, b);
  return range;
}

/** Brings a word into sight, given as "2:255:3". The mushaf turns its own pages. */
export function follow(name: string) {
  const range = rangeOf(name);
  if (!range) return;
  const { top, bottom } = range.getBoundingClientRect();
  const scroller = range.startContainer.parentElement!.closest<HTMLElement>(".main-scroll");
  const pane = scroller && scroller.scrollHeight > scroller.clientHeight + 1 && getComputedStyle(scroller).overflowY !== "visible" ? scroller : null;
  const from = Math.max(70, pane?.getBoundingClientRect().top ?? 0);
  const to = Math.min(innerHeight - 130, pane?.getBoundingClientRect().bottom ?? innerHeight);
  if (top >= from && bottom <= to) return;
  (pane ?? window).scrollBy({ top: top - from - (to - from) * 0.25, behavior: moves() ? "smooth" : "auto" });
}
