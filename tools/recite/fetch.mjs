/*
 * Puts the recitation checker's models in public/recite/v6, from the makers' own address:
 *   npm run models
 * Each file is checked against its published sum. ONNX Runtime comes from node_modules instead.
 */
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const from = "https://tilawa.dev/v6/";
const to = "../../public/recite/v6";
const { files } = await (await fetch(`${from}manifest.json`)).json();
for (const { path, bytes, sha256 } of files) {
  if (!/^(models|reference)\/[\w./-]+$/.test(path) || path.includes("..")) continue;
  const res = await fetch(from + path);
  if (!res.ok) throw new Error(`${res.status} for ${path}`);
  const file = new Uint8Array(await res.arrayBuffer());
  if (file.length !== bytes || createHash("sha256").update(file).digest("hex") !== sha256) throw new Error(`${path} is not what was published`);
  await mkdir(dirname(join(to, path)), { recursive: true });
  await writeFile(join(to, path), file);
  console.log(path, `${(bytes / 1e6).toFixed(1)} MB`);
}
