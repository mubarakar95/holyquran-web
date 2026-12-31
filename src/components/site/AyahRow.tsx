import Link from "next/link";
import type { Ayah } from "@/lib/quran";
import { surahHref } from "@/lib/search";
import { toArabicDigits } from "@/lib/types";
import AyahActions from "./AyahActions";
import { InLanguage } from "./InLanguage";

/** An ayah with its translations. Which of them show is up to the reader, in site.css. */
export default function AyahRow({ ayah }: { ayah: Ayah }) {
  return (
    <article id={ayah.key} data-ayah={ayah.key} className="ayah">
      <header className="ayah-head">
        <Link href={surahHref(ayah.surah, ayah.number)} prefetch={false} className="ayah-ref" title="Open this ayah on its own">
          {ayah.key}
        </Link>
        <AyahActions ayah={ayah.key} page={ayah.page} />
      </header>
      <p lang="ar" className="arabic ayah-arabic">
        <span data-copy>{ayah.arabic}</span> <span className="ayah-end">{`\u06dd${toArabicDigits(ayah.number)}`}</span>{" "}
      </p>
      <div className="ayah-meanings">
        <p lang="en" data-copy className="ayah-meaning in-en">{ayah.en}</p>
        <p lang="ml" data-copy className="ayah-meaning in-ml">{ayah.ml}</p>
        <InLanguage surah={ayah.surah} ayah={ayah.number} />
      </div>
    </article>
  );
}
