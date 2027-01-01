import { LANGUAGES } from "./languages";

export interface Prefs {
  en: boolean;
  ml: boolean;
  /** The code of one more language, or nothing. */
  other: string;
  /** The code of the language that was chosen to read in, or nothing: see tongue.ts. */
  tongue: string;
  /** Arabic alone, running on from ayah to ayah. */
  flow: boolean;
  /** Sizes of the Arabic and of the translations, in pixels. */
  arabic: number;
  meaning: number;
}

export const PREFS: Prefs = { en: true, ml: true, other: "", tongue: "", flow: false, arabic: 32, meaning: 17 };
export const ARABIC_SIZES = { min: 22, max: 54, step: 4 };
export const MEANING_SIZES = { min: 14, max: 26, step: 2 };

/**
 * Dresses the page in the reader’s preferences before it is first painted. Who
 * comes for the first time is met in the languages of their browser. Those who
 * have read here before keep what they had.
 */
export const PREFS_SCRIPT = `try{var l=localStorage,k="quran-site-prefs",r=l.getItem(k),s=JSON.parse(r||"{}");if(!r&&!l.getItem("quran-last-ayah")&&!l.getItem("quran-ayah-bookmarks")&&!l.getItem("quran-page")){var n=(navigator.languages||[navigator.language]).map(function(x){return x.slice(0,2).toLowerCase()});s={ml:n.indexOf("ml")>-1,other:n.filter(function(x){return ${JSON.stringify(LANGUAGES.map((l) => l.code))}.indexOf(x)>-1})[0]||""};l.setItem(k,JSON.stringify(s))}var p=Object.assign(${JSON.stringify(PREFS)},s),d=document.documentElement;["en","ml","flow","other"].forEach(function(k){d.dataset[k]=p[k]?"on":"off"});d.style.setProperty("--arabic-size",p.arabic+"px");d.style.setProperty("--meaning-size",p.meaning+"px")}catch(e){}`;
