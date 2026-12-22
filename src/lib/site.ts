export const SITE_NAME = "Quran Easy Malayalam";

export const SITE_DESCRIPTION =
  "Read, search and listen to the Holy Quran with English and Malayalam translations, word-by-word meanings, a 15-line mushaf and tools for learning it by heart.";

const host = process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || "http://localhost:3000";

/** The first page for a reader. "/" is kept for the landing page to come, and leads here until then. */
export const HOME = "/home";

/** Where the site is served, for links that must be whole. */
export const SITE_URL = (host.startsWith("http") ? host : `https://${host}`).replace(/\/$/, "");
