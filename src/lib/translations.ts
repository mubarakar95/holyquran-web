export const EDITIONS = {
  en: { id: "en.pickthall", name: "English", by: "Marmaduke Pickthall" },
  ml: { id: "ml.karakunnu", name: "Malayalam", by: "Karakunnu & Elayavoor" },
} as const;

export type Lang = keyof typeof EDITIONS;
export const LANGS = Object.keys(EDITIONS) as Lang[];
