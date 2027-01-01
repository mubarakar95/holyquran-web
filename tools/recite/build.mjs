// Puts the recitation checker in public/recite. Run fetch.mjs first, for its models.
import { build } from "esbuild";
import { copyFile, readFile, writeFile } from "node:fs/promises";

const out = "../../public/recite";
const common = { bundle: true, minify: true, platform: "browser", target: "safari16.4", legalComments: "inline" };

/**
 * Tilawa hears how long a sound is held, every 20 ms, but says nothing of it. This keeps what it heard, with where
 * each word was, for worker.js to measure the madd by. The build stops if the places for it are no longer there.
 */
const holds = {
  name: "holds",
  setup(b) {
    b.onLoad({ filter: /runtime[/\\]v6-session\.js$/ }, async ({ path }) => {
      let text = await readFile(path, "utf8");
      for (const [at, added] of [
        ["    const appendChunkBuffers = (ch) => {\n", "        heardHolds.push(ch.prosodyHolds20ms);\n"],
        ["    const openingChunks = [];\n", "    const heardHolds = [];\n    globalThis.heldIn = () => ({ words: getAlignedTimeline(true), frames: heardHolds });\n"],
      ]) {
        if (text.split(at).length !== 2) throw new Error(`v6-session.js has changed: ${at}`);
        text = text.replace(at, at + added);
      }
      return { contents: text, loader: "js" };
    });
  },
};

await build({
  ...common,
  plugins: [holds],
  entryPoints: ["worker.js"],
  format: "esm",
  // The runtime for the processor alone, which is half the size.
  alias: { "onnxruntime-web/all": "onnxruntime-web/wasm" },
  outfile: `${out}/worker.js`,
});
// For the app on the demo page, which asks for it by name.
await build({ ...common, entryPoints: ["../../src/lib/recite.ts"], format: "iife", globalName: "Recite", outfile: `${out}/recite.js` });

for (const file of ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"]) {
  await copyFile(`node_modules/onnxruntime-web/dist/${file}`, `${out}/${file}`);
}

// Their licences go where their files go.
const tilawa = await readFile("node_modules/@tilawa/core/LICENSE", "utf8");
await copyFile("node_modules/@tilawa/core/NOTICE.md", `${out}/NOTICE.md`);
const { copyright } = JSON.parse(await readFile(`${out}/v6/reference/ref-v6-45.json`, "utf8"));
await writeFile(
  `${out}/LICENSES.txt`,
  `Tilawa: worker.js and v6/models. https://github.com/yazinsai/tilawa\n\n${tilawa}\n
ONNX Runtime: worker.js and ort-wasm-simd-threaded. https://github.com/microsoft/onnxruntime\n
MIT License. Copyright (c) Microsoft Corporation. The same terms as above.\n
The Quran text: v6/reference. https://tanzil.net\n\n${copyright}\n`,
);
