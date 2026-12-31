import { LOOPS, made, ONCE, type Name } from "./fx";

/** Works out every sound of the film, out of its way, and hands each over as it is done: those that are heard first come first. */
const post = (name: Name) => {
  const ears = made(name);
  (self as unknown as Worker).postMessage({ name, ears }, ears.map((x) => x.buffer));
};
for (const name of ["doors", "room", "wind", "page", "fountain", "shut", "birds", ...ONCE, ...LOOPS] as Name[]) {
  if (seen(name)) post(name);
}
function seen(name: Name) {
  const all = ((self as unknown as { done?: Set<Name> }).done ??= new Set());
  return !all.has(name) && !!all.add(name);
}
self.close();
