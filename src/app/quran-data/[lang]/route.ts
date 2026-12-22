import { getEdition } from "@/lib/quran";
import { LANGS, type Lang } from "@/lib/translations";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

/** A whole translation, surah by surah, for searching in the browser. */
export async function GET(_: Request, { params }: { params: Promise<{ lang: string }> }) {
  return Response.json(await getEdition((await params).lang as Lang));
}
