/*
 * Where there is land, as points for the globe on the terrace: node land.mjs <land-110m.json> <out>
 * The map is Natural Earth's, which is in the public domain, as world-atlas packs it.
 * Each point is its latitude and longitude in hundredths of a degree.
 */
import fs from "node:fs";
const [from, out] = process.argv.slice(2);
const { arcs, transform: { scale, translate }, objects } = JSON.parse(fs.readFileSync(from));
const lines = arcs.map((arc) => {
  let [x, y] = [0, 0];
  return arc.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]]);
});
const ring = (ids) => ids.flatMap((id, i) => (id < 0 ? [...lines[~id]].reverse() : lines[id]).slice(i ? 1 : 0));
const rings = objects.land.geometries.flatMap((g) => (g.type === "Polygon" ? [g.arcs] : g.arcs)).flat().map(ring);
const land = (x, y) => {
  let inside = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [[ax, ay], [bx, by]] = [r[i], r[j]];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
  return inside;
};
const STEP = 1.55;
const points = [];
for (let lat = -58, row = 0; lat < 82; lat += STEP, row++) {
  const many = Math.round((360 * Math.cos((lat * Math.PI) / 180)) / STEP);
  for (let i = 0; i < many; i++) {
    const lon = ((i + (row % 2) / 2) / many) * 360 - 180;
    if (land(lon, lat)) points.push(Math.round(lat * 100), Math.round(lon * 100));
  }
}
fs.writeFileSync(out, Buffer.from(Int16Array.from(points).buffer));
console.log(points.length / 2, "points");
