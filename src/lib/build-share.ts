import "server-only";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const DAY = 24 * 60 * 60 * 1000;
/** Longer than any answer takes, tries and all. */
const GIVEN_UP = 90 * 1000;

const age = (file: string) => stat(file).then((s) => Date.now() - s.mtimeMs, () => Infinity);

/**
 * Loads something once for all the workers of a build, which would otherwise
 * each ask for it in the same moment, and be turned away. One of them loads it
 * and the others wait for its copy, which the builds of the next day use too.
 */
export async function shareInBuild<T>(name: string, load: () => Promise<T>): Promise<T> {
  const dir = path.join(/* turbopackIgnore: true */ process.cwd(), ".next", "cache", "shared");
  const file = path.join(dir, `${name}.json`);
  const lock = `${file}.lock`;
  await mkdir(dir, { recursive: true });
  for (;;) {
    if ((await age(file)) < DAY) return JSON.parse(await readFile(file, "utf8")) as T;
    const mine = await mkdir(lock).then(() => true, () => false);
    if (mine) {
      try {
        // Another may have finished between the look and the lock.
        if ((await age(file)) < DAY) continue;
        const loaded = await load();
        const draft = `${file}.${process.pid}`;
        await writeFile(draft, JSON.stringify(loaded));
        await rename(draft, file);
        return loaded;
      } finally {
        await rm(lock, { recursive: true, force: true });
      }
    }
    // Left by a build that was stopped.
    const held = await age(lock);
    if (held > GIVEN_UP && held < Infinity) await rm(lock, { recursive: true, force: true });
    await new Promise((r) => setTimeout(r, 250));
  }
}
