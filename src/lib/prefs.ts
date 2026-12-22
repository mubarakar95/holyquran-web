export interface Prefs {
  en: boolean;
  ml: boolean;
  /** Arabic alone, running on from ayah to ayah. */
  flow: boolean;
  /** Sizes of the Arabic and of the translations, in pixels. */
  arabic: number;
  meaning: number;
}

export const PREFS: Prefs = { en: true, ml: true, flow: false, arabic: 32, meaning: 17 };
export const ARABIC_SIZES = { min: 22, max: 54, step: 4 };
export const MEANING_SIZES = { min: 14, max: 26, step: 2 };

/** Dresses the page in the reader’s preferences before it is first painted. */
export const PREFS_SCRIPT = `try{var p=Object.assign(${JSON.stringify(PREFS)},JSON.parse(localStorage.getItem("quran-site-prefs")||"{}")),d=document.documentElement;["en","ml","flow"].forEach(function(k){d.dataset[k]=p[k]?"on":"off"});d.style.setProperty("--arabic-size",p.arabic+"px");d.style.setProperty("--meaning-size",p.meaning+"px")}catch(e){}`;
