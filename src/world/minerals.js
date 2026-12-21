import { CHUNK } from "../data/constants.js";
const stride = (CHUNK + 2) ** 2;
import { byRegion } from "../data/expedition.js";
import { hash } from "./noise.js";

// A lode straddles two or three columns. Its anchor and depth depend only on world space.
export function inlay(x, z, h, c, seed, data, index) {
  const gx = Math.floor(x / 5),
    gz = Math.floor(z / 5);
  const dx = x - gx * 5 - Math.floor(hash(gx, gz, seed + 640) * 4);
  const dz = z - gz * 5 - Math.floor(hash(gx, gz, seed + 641) * 4);
  if (dx < 0 || dx > 1 || dz < 0 || dz > 1 || dx + dz > 1) return;
  const roll = hash(gx, gz, seed + 642);
  if (roll < 0.5 && h > 70 && c.distance > 16) {
    const depth = roll < 0.13 ? 0 : 1 + Math.floor(roll * 9);
    data[index - depth * stride] = byRegion[c.biome].ore;
  }
  // Deep seams occur under every biome. Never replace water, decorations or air.
  for (const y of [4, 6, 9, 34, 36]) {
    if (hash(gx, gz, seed + 650 + y) > 0.17) continue;
    const at = index - (h - y) * stride,
      id = data[at];
    if (id === 3 || id === 58 || id === 4) data[at] = 88;
  }
}
export function palm(put, x, h, z) {
  for (let i = 0; i < 6; i++) put(x, h + i, z, 9);
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    for (let j = 1; j <= 3; j++) {
      put(x + dx * j, h + (j === 3 ? 5 : 6), z + dz * j, 89);
      if (j === 1) put(x + dx, h + 5, z + dz, 89);
    }
  }
  put(x, h + 6, z, 89);
  put(x, h + 7, z, 89);
}
