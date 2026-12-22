import type { Theme } from "./aura";

export const THEMES: Theme[] = ["light", "creme", "dark"];

/** Run in <head>, so that no page is first painted in the wrong theme. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("quran-theme");if(t==="creme"||t==="dark")document.documentElement.classList.add(t)}catch(e){}`;
