import { generateContinent } from "./terrain-v3.js";
import { surfaceHeight } from "./regions.js";
// Generation version is part of every save. Version 1 retains the shipped landscape.
import * as legacy from "./terrain-legacy.js";
import { generateNewChunk } from "./terrain-v2.js";
import { baseColumn } from "./biomes.js";
import { villagesNear, flattenVillage } from "./structures.js";
export { PAD, pindex, interior } from "./terrain-legacy.js";
export function groundHeight(x, z, seed, map = "classic", version = 1) {
  if (version >= 3) return surfaceHeight(x, z, seed, map);
  if (version === 1) return legacy.groundHeight(x, z, seed, map);
  const c = baseColumn(x, z, seed, map);
  return flattenVillage(
    c.continuousHeight,
    x,
    z,
    villagesNear(Math.floor(x / 16), Math.floor(z / 16), seed, map),
  );
}
export function treeBlocks(x, z, seed, kind = 9, map = "classic", version = 1) {
  const blocks = legacy.treeBlocks(x, z, seed, kind, map);
  if (version === 1) return blocks;
  const delta =
    groundHeight(x, z, seed, map, version) -
    legacy.groundHeight(x, z, seed, map);
  return blocks.map(([x, y, z, b]) => [x, y + delta, z, b]);
}
export function generateChunk(
  cx,
  cz,
  seed,
  edits = [],
  map = "classic",
  version = 1,
) {
  if (version >= 3)
    return generateContinent(
      cx,
      cz,
      seed,
      edits,
      map,
      version >= 4,
      version >= 5,
      version >= 6,
    );
  return version === 1
    ? legacy.generateChunk(cx, cz, seed, edits, map)
    : generateNewChunk(cx, cz, seed, edits, map);
}
