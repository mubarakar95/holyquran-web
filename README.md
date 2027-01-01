# HolyQuran

A website for reading, hearing and memorising the Quran, with translations in 25 languages.

**[Open the site](https://www.holyquran.si)** · **[Try the app in your browser](https://www.holyquran.si/demo)** · **[Watch the 3D film](https://www.holyquran.si/journey)**

![The landing page: a mushaf on a carved stand in a palace over the clouds, seen through a tiled arch, with the title in the sky behind the dome](docs/images/landing.webp)

## What it does

- **Read** any of the 114 surahs ayah by ayah, with its meaning in any of 25 languages. A first visit starts in the language of the browser.
- **Open the mushaf**, all 604 pages in the 15-line layout of the Madinah print, with pages that turn.
- **Listen** to 10 reciters, with repeat and playback speed, and to the meaning read aloud in 9 languages, by itself or with the Arabic.
- **Recite, and have each word checked.** A speech model runs in the browser, follows the voice across the page and marks words that were left out, added or changed. It can hide the text until it is recited. No sound leaves the device.
- **Learn the words** with flash cards and quizzes, by surah, juz or page.
- **Learn by heart** with a plan for a surah, a juz or the whole Quran: new lessons each day, what you hold brought back before it fades, and a check of every word you recite from memory.
- **Tell similar verses apart** by practising 324 pairs of ayahs that are easily confused when reciting from memory.
- **Search** in Arabic, English and Malayalam, or go straight to a place by typing `2:255` or `juz 30`.
- **Keep your place.** Bookmarks, settings and reading progress stay in the browser, with no account.

It has light, creme and dark themes, and layouts for phones and desktops.

| Reading a surah | The mushaf |
| --- | --- |
| ![Surah Al-Kahf with its translations and study panels](docs/images/reading.webp) | ![Two facing pages of the mushaf](docs/images/mushaf.webp) |

<p align="center">
  <img src="public/landing/screens/read-light.webp" width="200" alt="Reading on a phone">
  <img src="public/landing/screens/mushaf-dark.webp" width="200" alt="The mushaf on a phone, in the dark theme">
  <img src="public/landing/screens/learn-light.webp" width="200" alt="Learning words on a phone">
  <img src="public/landing/screens/pairs-creme.webp" width="200" alt="Similar verses on a phone, in the creme theme">
</p>

## How it is built

| Part | Made with |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4 and hand-written CSS |
| Graphics | three.js, and WebGL shaders written for the site |
| Accounts and sync | Supabase, with row-level security |
| Hosting | Vercel |

Some parts that took the most thought:

- **A mushaf made of text.** Each page is set in Quran fonts from its own word-by-word layout data, not shown as a scanned picture. Pages and fonts are kept in IndexedDB once loaded, and there are fallback sources if one does not answer.
- **A listener on the device.** [Tilawa](https://github.com/yazinsai/tilawa) runs on ONNX Runtime in a worker, fed by an audio worklet, and is fetched only when someone first recites. The marks are painted with the CSS Custom Highlight API, so the Arabic text itself is never split or changed. The demo app uses the same engine. See [`src/lib/recite.ts`](src/lib/recite.ts) and [`tools/recite`](tools/recite).
- **Light on every pane.** The glowing cards and skies are fragment shaders. One hidden WebGL canvas draws them all and copies each to its own pane, because browsers limit how many WebGL contexts a page can have. See [`src/lib/light.ts`](src/lib/light.ts).
- **A film you scroll through.** [`/journey`](https://www.holyquran.si/journey) is a three.js scene driven by wheel, touch or keyboard. three.js is loaded only on the pages that play the film. See [`src/components/journey`](src/components/journey).
- **Motion you can turn off.** The film offers a calm version before it starts, and the landing page has its own switch at its foot.
- **Fast pages.** Surah and juz pages are built ahead of time. A service worker keeps what has been opened, so it can be read again offline.

## Run it yourself

You need Node.js 20.9 or later and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/mubarakar95/holyquran-web.git
cd holyquran-web
pnpm install
pnpm dev
```

Then open <http://localhost:3000>. An internet connection is needed for translations, mushaf pages and audio.

### Settings

Reading, the mushaf, search and similar verses work with no settings. The Learn page and signing in need a Supabase project. Put the values in a file named `.env.local`:

| Name | What it is for |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Learn, and signing in to save progress |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The same |
| `GEMINI_API_KEY` | Optional. Matches Malayalam phrases and audio to the Arabic words |
| `NEXT_PUBLIC_SITE_URL` | Optional. The address used in links that must be complete |

The tables for saved progress are in [`scripts/supabase-schema.sql`](scripts/supabase-schema.sql).

### Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Runs the site while you work on it |
| `pnpm build` | Builds it for production |
| `pnpm start` | Serves the production build |
| `pnpm lint` | Checks the code style |

## Where things are

```text
src/app                  Pages and API routes
src/components/site      The website around the text: navigation, player, search
src/components/mushaf    The book and its tools
src/components/glass     The glass, light and icons used everywhere
src/components/journey   The film
src/components/landing   The landing page
src/lib                  Quran data, search, progress and themes
public                   Data files, artwork and the service worker
public/app               The HolyQuran app, a Flutter project, built for the demo page
scripts                  Tools that prepare the data
```

## Sources

- **Translations:** Marmaduke Pickthall (English), and Karakunnu and Elayavoor (Malayalam), from [Al Quran Cloud](https://alquran.cloud).
- **Mushaf layout and fonts:** [quran-qcf4](https://github.com/MohamadHajjRabee/quran-qcf4).
- **Recitations:** Islamic Network, [Quran.com](https://quran.com) and [EveryAyah](https://everyayah.com). The Malayalam audio is from [Lalithasaram](https://lalithasaram.net).
- **Similar verses:** built from [Quran_Mutashabihat_Data](https://github.com/Waqar144/Quran_Mutashabihat_Data) and [quran-mutashabihat](https://github.com/srmdn/quran-mutashabihat).
- **Landing page artwork:** made with Google Flow.

A translation carries meanings of the Quran, not the Quran itself. AI does not write any Quran text or ayah translation here. It is used only to match Malayalam phrases and audio to the Arabic words.
