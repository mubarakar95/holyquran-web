import Link from "next/link";
import type { CSSProperties, MouseEvent } from "react";
import { IconTile, TINTS } from "@/components/glass/kit";
import type { QalamName } from "@/components/glass/Qalam";
import { usePlaces } from "@/components/site/SiteNav";
import { PLACES } from "./film/places";

export interface Door {
  /** The building that stands for it. */
  id: number;
  href: string;
  label: string;
  icon: QalamName;
  tint: string;
  /** Where the reader is in it, as the navigation of the site says it. */
  note: string;
  line: string;
}

const LINES: Record<string, [id: number, line: string]> = {
  "/home": [PLACES.quran, "Every surah, with what it means and how it sounds."],
  "/mushaf": [PLACES.mushaf, "Fifteen lines to a page, as it is printed."],
  "/learn": [PLACES.learn, "The words of the Quran, on cards and in a quiz."],
  "/mushtabihat": [PLACES.similar, "Ayahs that are easily mixed up, and a quiz on them."],
  "/bookmarks": [PLACES.bookmarks, "The ayahs you kept a place in."],
};

/** The ways into the site that have a building in the city, and search. */
export function useDoors(): Door[] {
  return [
    ...usePlaces().filter((p) => p.href in LINES).map(({ href, label, icon, tint, note }) => ({ id: LINES[href][0], href, label, icon, tint, note, line: LINES[href][1] })),
    { id: PLACES.search, href: "/search", label: "Search", icon: "search", tint: TINTS.rose, note: "Any word", line: "An ayah, by any word you remember of it." },
  ];
}

interface Props {
  doors: Door[];
  on: boolean;
  picked: number;
  onPick: (id: number) => void;
  onEnter: (door: Door) => void;
}

/** A sign over each building of the city. Journey.tsx puts them where the buildings are. */
export default function Signs({ doors, on, picked, onPick, onEnter }: Props) {
  const press = (e: MouseEvent, door: Door) => {
    // A new tab is the browser's to open.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onEnter(door);
  };
  return (
    <nav aria-label="Places" className="posts" data-on={on || undefined} inert={!on}>
      {doors.map((door) => (
        <Link
          key={door.id}
          href={door.href}
          prefetch={on ? undefined : false}
          className="post"
          data-id={door.id}
          data-picked={picked === door.id || undefined}
          style={{ "--tint": door.tint } as CSSProperties}
          draggable={false}
          onClick={(e) => press(e, door)}
          onPointerEnter={(e) => e.pointerType === "mouse" && onPick(door.id)}
          onPointerLeave={(e) => e.pointerType === "mouse" && onPick(0)}
          onFocus={() => onPick(door.id)}
          onBlur={() => onPick(0)}
        >
          <span className="post-board">
            <IconTile icon={door.icon} tint={door.tint} size={38} />
            <span className="post-name"><b>{door.label}</b> <small>{door.note}</small></span>
            <span className="post-more"><span>{door.line}</span></span>
          </span>
          <i aria-hidden />
        </Link>
      ))}
    </nav>
  );
}
