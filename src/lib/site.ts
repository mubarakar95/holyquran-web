export const SITE_NAME = "HolyQuran AI";

export const SITE_DESCRIPTION =
  "Read, listen to and memorise the Holy Quran: translations in 25 languages, word-by-word meanings, a 15-line mushaf, and an AI that listens as you recite and marks your slips.";

const host = process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || "http://localhost:3000";

/** The first page for a reader. "/" is for one who has yet to become one. */
export const HOME = "/home";

/** Where the site is served, for links that must be whole. */
export const SITE_URL = (host.startsWith("http") ? host : `https://${host}`).replace(/\/$/, "");
