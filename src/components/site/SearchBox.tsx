"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import Qalam from "@/components/glass/Qalam";
import { findPlace, findSurahs, surahHref, type Place } from "@/lib/search";

const searchHref = (q: string) => `/search?q=${encodeURIComponent(q)}`;

/** Finds a surah, an ayah, a juz or a page by name, or else searches the text. */
export default function SearchBox({
  initial = "",
  large = false,
  slash = false,
  className = "",
}: {
  initial?: string;
  large?: boolean;
  /** Whether pressing "/" goes to it. */
  slash?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initial);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);

  const q = query.trim();
  const place = q ? findPlace(q) : null;
  const options: Place[] = q
    ? [
        ...(place ? [place] : []),
        ...findSurahs(q).slice(0, 5).map((s) => ({ href: surahHref(s.id), label: `${s.id}. ${s.name}`, note: s.meaning })),
        { href: searchHref(q), label: `Search for “${q}”`, note: "In the text and translations" },
      ]
    : [];

  useEffect(() => {
    if (!slash) return;
    const press = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [slash]);

  const go = (href: string) => {
    setOpen(false);
    setAt(-1);
    // The one in the header stays on the page it leads to.
    if (slash) setQuery("");
    input.current?.blur();
    router.push(href);
  };

  const press = (e: KeyboardEvent) => {
    if (e.key === "Escape") setOpen(false);
    if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || !options.length) return;
    e.preventDefault();
    setOpen(true);
    setAt((now) => (e.key === "ArrowDown" ? (now + 1) % options.length : (now <= 0 ? options.length : now) - 1));
  };

  return (
    <form
      role="search"
      action="/search"
      className={`search-box ${large ? "large" : ""} ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (q) go(options[at]?.href ?? place?.href ?? searchHref(q));
      }}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <div className="field">
        <Qalam name="search" size={large ? 22 : 18} />
        <input
          ref={input}
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          dir="auto"
          aria-label="Search the Quran"
          placeholder={large ? "Surah, 2:255, juz 30, or any word" : "Surah, 2:255 or any word"}
          role="combobox"
          aria-expanded={open && options.length > 0}
          aria-controls={id}
          aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setAt(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={press}
        />
        {slash && !query && <kbd className="key max-xl:hidden" aria-hidden>/</kbd>}
      </div>
      {open && options.length > 0 && (
        <ul id={id} role="listbox" aria-label="Suggestions" className="search-options">
          {options.map((o, i) => (
            <li
              key={o.href}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === at}
              // Before the input loses its place to the press.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(o.href)}
            >
              <span className="truncate font-semibold">{o.label}</span>
              <span className="ml-auto shrink-0 text-[13px] text-[var(--muted)]">{o.note}</span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
