import type { Metadata } from "next";
import Sky from "@/components/glass/Sky";
import { auraStyle } from "@/lib/aura";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";
import { EDITIONS } from "@/lib/translations";
import { RECITERS } from "@/lib/types";

export const metadata: Metadata = {
  title: "About and sources",
  description: `What ${SITE_NAME} is, and where its translations and recitations come from.`,
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div className="wide pt-8 max-sm:pt-5">
    <article className="prose card" style={auraStyle("sage")}>
      <Sky aura="sage" />
      <h1 className="page-title">About {SITE_NAME}</h1>
      <p>{SITE_DESCRIPTION}</p>

      <div className="prose-columns">
      <section>
      <h2>Translations</h2>
      <p>A translation carries meanings of the Quran, not the Quran itself. For rulings or study, ask a qualified teacher.</p>
      <ul>
        {Object.values(EDITIONS).map((e) => <li key={e.id}>{e.name}: {e.by}</li>)}
      </ul>
      <p>Both are supplied by <a href="https://alquran.cloud">Al Quran Cloud</a>.</p>

      </section>
      <section>
      <h2>Recitations</h2>
      <ul>
        {RECITERS.map((r) => <li key={r.id}>{r.name}</li>)}
      </ul>
      <p>
        The Arabic recordings are streamed from the Islamic Network and <a href="https://quran.com">Quran.com</a>. The Malayalam ones, in the mushaf,
        are from <a href="https://lalithasaram.net">Lalithasaram</a>.
      </p>

      </section>
      <section>
      <h2>What is kept about you</h2>
      <p>
        Bookmarks, settings, the ayahs you have read and the place you reached are kept in your own browser. If you sign in under Learn or Similar verses, your progress there is
        also saved to your account.
      </p>
      </section>
      </div>
    </article>
    </div>
  );
}
