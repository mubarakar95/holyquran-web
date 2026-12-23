import type { Theme } from "./aura";

export const THEMES: Theme[] = ["light", "creme", "dark"];

/** Run in <head>, so that no page is first painted in the wrong theme. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("quran-theme");if(t==="creme"||t==="dark")document.documentElement.classList.add(t)}catch(e){}`;

/** Puts the whole site in a theme, and keeps it. */
export function wearTheme(theme: Theme) {
  const { classList } = document.documentElement;
  classList.remove("dark", "creme");
  if (theme !== "light") classList.add(theme);
  try {
    localStorage.setItem("quran-theme", theme);
  } catch {}
}
