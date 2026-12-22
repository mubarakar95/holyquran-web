import { useSyncExternalStore } from "react";
import type { Theme } from "@/lib/aura";

function watch(changed: () => void) {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

function worn(): Theme {
  const { classList } = document.documentElement;
  return classList.contains("dark") ? "dark" : classList.contains("creme") ? "creme" : "light";
}

/** The theme now worn by the page. */
export const useTheme = (): Theme => useSyncExternalStore(watch, worn, () => "light");
