import type { Ayah } from "@/lib/quran";
import AyahRow from "./AyahRow";

const BASMALA = "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ";

/** Ayahs of one surah, one after another, opened by the basmala where the surah has one. */
export default function Reading({ ayahs }: { ayahs: Ayah[] }) {
  const { surah, number } = ayahs[0];
  // It is itself the first ayah of al-Fatihah, and at-Tawbah has none.
  const basmala = number === 1 && surah !== 1 && surah !== 9;
  return (
    <div className="card reading">
      {basmala && <p lang="ar" className="arabic basmala">{BASMALA}</p>}
      <div className="reading-ayahs">
        {ayahs.map((a) => <AyahRow key={a.key} ayah={a} />)}
      </div>
    </div>
  );
}
