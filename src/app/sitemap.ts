import type { MetadataRoute } from "next";
import { surahHref } from "@/lib/search";
import { HOME, SITE_URL } from "@/lib/site";
import { JUZ_STARTS, SURAHS } from "@/lib/surahs";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "",
    HOME,
    "/journey",
    "/demo",
    "/mushaf",
    "/hifz",
    "/ai",
    "/learn",
    "/mushtabihat",
    "/search",
    "/about",
    ...SURAHS.map((s) => surahHref(s.id)),
    ...JUZ_STARTS.map((_, i) => `/juz/${i + 1}`),
    ...SURAHS.flatMap((s) => Array.from({ length: s.ayahs }, (_, i) => surahHref(s.id, i + 1))),
  ];
  return paths.map((path) => ({ url: SITE_URL + path }));
}
