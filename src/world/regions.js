// The old generators keep their original vertical datum. V3 raises sea level
// to reserve three underground strata inside the existing 128-voxel column.
import { noise, hash } from "./noise.js";
import { BIOMES, smooth } from "./biomes.js";
import { villagesNear, flattenVillage } from "./structures.js";
export const RISE = 54,
  TIDE = 69;
export const ORIGIN = { x: 2.5, z: 7.5 };
const ids = ["meadow", "desert", "jungle", "mountain"];
const mix = (a, b, t) => a + (b - a) * t;
export function regionAt(x, z, seed) {
  const d = Math.hypot(x - ORIGIN.x, z - ORIGIN.z);
  const heat =
    noise(x / 196, z / 196, seed + 701) * 0.76 +
    noise(x / 74, z / 74, seed + 1221) * 0.24;
  const rain =
    noise(x / 215, z / 215, seed + 719) * 0.78 +
    noise(x / 81, z / 81, seed + 1092) * 0.22;
  const rough = (noise(x / 112, z / 112, seed + 739) - 0.5) * 47;
  // Hot dry plains become dunes earlier; wet valleys bring the canopy inland.
  const a = smooth(255, 345, d + rough + (heat - rain) * 118);
  const b = smooth(550, 650, d - rough + (rain - 0.5) * 159);
  const c = smooth(840, 960, d + rough + (0.5 - heat) * 161);
  const weights = [1 - a, a - b, b - c, c];
  const biome = ids[weights.indexOf(Math.max(...weights))];
  return { distance: d, temperature: heat, humidity: rain, weights, biome };
}
export function landscape(x, z, seed, map = "classic") {
  const c = regionAt(x, z, seed),
    [grass, sand, forest, alpine] = c.weights;
  const n = noise(x / 49, z / 49, seed + 761),
    fine = noise(x / 13, z / 13, seed + 762);
  const fold = 1 - Math.abs(2 * noise(x / 74, z / 74, seed + 765) - 1);
  const hill = map === "highlands" ? 1.7 : map === "meadow" ? 0.48 : 1;
  const meadow = 74 + (n - 0.5) * 5.4 * hill + (fine - 0.5) * 1.9;
  const dune =
    77 +
    7 * n +
    Math.sin(x * 0.106 + z * 0.048 + 5 * noise(x / 64, z / 64, seed + 85)) *
      2.65;
  const jungle = 76 + 7 * n + (fine - 0.5) * 3;
  const peak = 78 + 34 * fold ** 2 + 9 * n + 4 * (fine - 0.5);
  let h = meadow * grass + dune * sand + jungle * forest + peak * alpine;
  const river = Math.abs(noise(x / 154, z / 154, seed + 773) - 0.5);
  const wet =
    (1 - smooth(0.011, map === "meadow" ? 0.067 : 0.05, river)) *
    smooth(78, 120, c.distance) *
    (grass + forest);
  h = mix(h, 67 + river * 22, wet);
  if (map === "islands") {
    const shore = Math.hypot(
      x - Math.round(x / 104) * 104,
      z - Math.round(z / 104) * 104,
    );
    h = mix(
      h,
      65 + fine * 2,
      smooth(31, 54, shore) * grass * smooth(30, 56, c.distance),
    );
  }
  const pond = Math.hypot((x - 21) * 0.9, z + 12);
  h = mix(h, Math.min(h, 66 + pond * 0.31), 1 - smooth(14, 21, pond));
  const clearing = Math.max(Math.abs(x - 1) / 7, Math.abs(z - 8) / 6);
  h = mix(74, h, smooth(1, 2.45, clearing));
  // Keep a dry, accessible landing at the first cavern on every map preset.
  if (Math.abs(x - 32) < 16 && Math.abs(z + 96) < 16)
    h = mix(72, h, smooth(5, 16, Math.hypot(x - 32, z + 96)));
  h = Math.max(65, Math.min(119, h));
  const surface =
    h <= 70
      ? 5
      : hash(x, z, seed + 779) < smooth(0.2, 0.8, sand)
        ? 5
        : h > 101 && alpine > 0.5
          ? 45
          : h > 89 && alpine > 0.36
            ? 3
            : 1;
  const tint = [0, 1, 2].map(
    (i) =>
      grass * BIOMES.meadow.tint[i] +
      sand * BIOMES.desert.tint[i] +
      forest * BIOMES.jungle.tint[i] +
      alpine * BIOMES.mountain.tint[i],
  );
  return { ...c, tint, surface, height: Math.floor(h), continuousHeight: h };
}
export function towns(cx, cz, seed, map) {
  return villagesNear(cx, cz, seed, map, landscape);
}
export function surfaceHeight(x, z, seed, map) {
  const h = landscape(x, z, seed, map).continuousHeight;
  return flattenVillage(
    h,
    x,
    z,
    towns(Math.floor(x / 16), Math.floor(z / 16), seed, map),
  );
}
export function describeRegion(x, y, z, seed, map) {
  const wx = Math.floor(x),
    wz = Math.floor(z),
    col = landscape(wx, wz, seed, map);
  const height = flattenVillage(
    col.continuousHeight,
    wx,
    wz,
    towns(Math.floor(wx / 16), Math.floor(wz / 16), seed, map),
  );
  const depth = Math.max(0, Math.floor(height + 1 - y + 0.05));
  return {
    ...BIOMES[col.biome],
    height,
    depth,
    distance: col.distance,
    weights: col.weights,
    region: col.biome,
    raised: true,
  };
}
export function locateRegion(seed, id, map) {
  const start = { meadow: 12, desert: 431, jungle: 728, mountain: 1080 }[id];
  if (!start) return null;
  for (let r = start; r < start + 110; r += 9)
    for (let i = 0; i < 48; i++) {
      const x = Math.round(ORIGIN.x + r * Math.sin((i * Math.PI) / 24)),
        z = Math.round(ORIGIN.z - r * Math.cos((i * Math.PI) / 24));
      const col = landscape(x, z, seed, map);
      if (col.biome === id && col.height > (id === "mountain" ? 105 : 70))
        return {
          ...col,
          x: x + 0.5,
          y: surfaceHeight(x, z, seed, map) + 1,
          z: z + 0.5,
        };
    }
  return null;
}
