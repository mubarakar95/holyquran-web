"use client";

import Link from "next/link";
import { useState, type MouseEvent } from "react";
import { IconButton } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import { toggleAyahBookmark, useBookmarks } from "@/lib/reading";
import { surahHref } from "@/lib/search";
import { usePlayer } from "./Player";
import { useRecite } from "./ReciteButton";

/** What is on show of an ayah, for pasting elsewhere. */
function textOf(button: HTMLElement, key: string) {
  const row = button.closest("[data-ayah]");
  const parts = [...(row?.querySelectorAll<HTMLElement>("[data-copy]") ?? [])].filter((p) => p.offsetParent);
  return [...parts.map((p) => p.textContent?.trim()), `Quran ${key}`].join("\n\n");
}

export default function AyahActions({ ayah, page }: { ayah: string; page: number }) {
  const { current, playing, toggle } = usePlayer();
  const recite = useRecite();
  const saved = useBookmarks().includes(ayah);
  const [did, setDid] = useState<"copied" | "linked" | "failed" | null>(null);
  const on = playing && current === ayah;

  const copy = async (text: string, done: "copied" | "linked") => {
    try {
      await navigator.clipboard.writeText(text);
      setDid(done);
    } catch {
      setDid("failed");
    }
    setTimeout(() => setDid(null), 1800);
  };

  const share = async () => {
    const [s, a] = ayah.split(":").map(Number);
    const url = `${location.origin}${surahHref(s, a)}`;
    // Phones have a sheet for this. Elsewhere the link is copied.
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ title: `Quran ${ayah}`, url }).catch(() => {});
    } else await copy(url, "linked");
  };

  return (
    <div className="ayah-actions">
      <IconButton icon={on ? "pause" : "play"} size={19} label={`${on ? "Pause" : "Play"} ${ayah}`} className={on ? "on" : ""} onClick={() => toggle(ayah)} />
      <IconButton icon="mic" size={19} label={`Recite from ${ayah}`} onClick={() => recite(ayah)} />
      <IconButton
        icon="bookmark"
        size={19}
        label={saved ? `Remove bookmark from ${ayah}` : `Bookmark ${ayah}`}
        aria-pressed={saved}
        className={saved ? "on" : ""}
        nuqta={saved ? "var(--mid)" : undefined}
        onClick={() => toggleAyahBookmark(ayah)}
      />
      <IconButton
        icon={did === "copied" ? "check" : "copy"}
        size={19}
        label={`Copy ${ayah}`}
        onClick={(e: MouseEvent<HTMLButtonElement>) => copy(textOf(e.currentTarget, ayah), "copied")}
      />
      <IconButton icon={did === "linked" ? "check" : "link"} size={19} label={`Share ${ayah}`} onClick={share} />
      <Link href={`/page/${page}`} prefetch={false} className="icon-btn" aria-label={`See ${ayah} in the mushaf, page ${page}`} title={`Mushaf, page ${page}`}>
        <Qalam name="mushaf" size={19} />
      </Link>
      <span role="status" className="ayah-did">
        {did === "copied" ? "Copied" : did === "linked" ? "Link copied" : did === "failed" ? "Could not copy" : ""}
      </span>
    </div>
  );
}
