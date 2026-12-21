import { noise, hash } from "./noise.js";
export const BIOMES = Object.freeze({
  meadow: {
    id: "meadow",
    name: "朝露原野",
    surface: 1,
    tint: [1, 1, 1],
    fog: "#dcebd0",
    sky: "#78cffe",
  },
  desert: {
    id: "desert",
    name: "琥珀沙海",
    surface: 5,
    tint: [1.12, 1.02, 0.72],
    fog: "#efd9a4",
    sky: "#91d7ef",
  },
  jungle: {
    id: "jungle",
    name: "青藤雨林",
    surface: 1,
    tint: [0.75, 0.94, 0.81],
    fog: "#bed6ba",
    sky: "#71c7d8",
  },
  mountain: {
    id: "mountain",
    name: "白岚群峰",
    surface: 3,
    tint: [0.86, 0.96, 0.94],
    fog: "#d6e5ee",
    sky: "#83bde9",
  },
  cave: {
    id: "cave",
    name: "萤晶回廊",
    surface: 3,
    tint: [1, 1, 1],
    fog: "#607b87",
    sky: "#9ac9d8",
  },
});
export const smooth = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

/** Continuous climate fields: surface choice, height and tint share the same weights. */
export function climateAt(x, z, seed, map = "classic") {
  const temperature =
    noise(x / 300, z / 300, seed + 701) * 0.8 +
    noise(x / 93, z / 93, seed + 702) * 0.2;
  const humidity =
    noise(x / 280, z / 280, seed + 719) * 0.8 +
    noise(x / 117, z / 117, seed + 720) * 0.2;
  const continentalness = noise(x / 370, z / 370, seed + 739);
  const centers = [
    [0.4, 0.45, 0.4],
    [0.79, 0.2, 0.48],
    [0.73, 0.81, 0.46],
    [0.39, 0.43, 0.84],
  ];
  let weights = centers.map(([t, h, c]) =>
    Math.exp(
      -(
        (temperature - t) ** 2 +
        (humidity - h) ** 2 +
        (continentalness - c) ** 2 * 1.7
      ) * 16,
    ),
  );
  if (map === "meadow") {
    weights[0] *= 2.5;
    weights[3] *= 0.35;
  }
  if (map === "highlands") weights[3] *= 2.8;
  const sum = weights.reduce((a, b) => a + b, 0);
  weights = weights.map((w) => w / sum);
  const sanctuary = 1 - smooth(60, 120, Math.hypot(x, z));
  weights = weights.map(
    (w, i) => w * (1 - sanctuary) + (i === 0 ? sanctuary : 0),
  );
  const ids = ["meadow", "desert", "jungle", "mountain"],
    biome = ids[weights.indexOf(Math.max(...weights))];
  const tint = [0, 0, 0];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) tint[j] += BIOMES[ids[i]].tint[j] * weights[i];
  return { temperature, humidity, continentalness, weights, biome, tint };
}
export function baseColumn(x, z, seed, map = "classic") {
  const c = climateAt(x, z, seed, map),
    n = noise(x / 38, z / 38, seed + 761),
    fine = noise(x / 12, z / 12, seed + 762);
  const ridge = 1 - Math.abs(noise(x / 66, z / 66, seed + 765) * 2 - 1);
  const heights = [
    20 + (n - 0.5) * 5 + (fine - 0.5) * 1.8,
    23 + n * 11 + Math.sin(x * 0.06 + noise(x / 67, z / 67, seed) * 4) * 2,
    24 + n * 12 + (fine - 0.5) * 3,
    30 + ridge ** 2 * 92 + (fine - 0.5) * 7,
  ];
  let h = c.weights.reduce((sum, w, i) => sum + w * heights[i], 0);
  const river = Math.abs(noise(x / 155, z / 155, seed + 773) - 0.5),
    riverBlend = 1 - smooth(0.012, 0.046, river);
  if (Math.hypot(x, z) > 90) h = lerp(h, 13 + river * 25, riverBlend * 0.95);
  if (map === "islands") {
    const gx = Math.round(x / 92),
      gz = Math.round(z / 92),
      r = Math.hypot(x - gx * 92, z - gz * 92);
    h = lerp(10 + fine * 3, h, 1 - smooth(27, 48, r));
  }
  const lake = Math.hypot((x - 21) * 0.9, z + 12);
  if (lake < 18) h = Math.min(h, 12 + lake * 0.24);
  const clearing = Math.max(Math.abs(x - 1) / 7, Math.abs(z - 8) / 6);
  if (clearing < 2.8)
    h = lerp(
      h,
      20,
      smooth(0, 1, Math.max(0, Math.min(1, (2.8 - clearing) / 1.8))),
    );
  h = Math.max(7, Math.min(116, h));
  let surface = 1;
  if (h <= 16) surface = 5;
  else if (
    c.weights[1] > 0.28 &&
    hash(x, z, seed + 779) < smooth(0.28, 0.68, c.weights[1])
  )
    surface = 5;
  else if (c.biome === "mountain" && h > 47) surface = h > 77 ? 45 : 3;
  return { ...c, height: Math.floor(h), continuousHeight: h, surface };
}
export function noise3(x, y, z, seed) {
  const iy = Math.floor(y),
    f = y - iy,
    t = f * f * (3 - 2 * f);
  return lerp(
    noise(x, z, seed + iy * 1307),
    noise(x, z, seed + (iy + 1) * 1307),
    t,
  );
}
export function findBiome(seed, id, map = "classic", radius = 2000) {
  for (let r = 0; r <= radius; r += 48)
    for (let a = 0; a < Math.max(8, r / 12); a++) {
      const theta = (a / Math.max(8, r / 12)) * Math.PI * 2,
        x = Math.round(Math.cos(theta) * r),
        z = Math.round(Math.sin(theta) * r),
        c = baseColumn(x, z, seed, map);
      if (
        c.biome === id &&
        c.height > 17 &&
        (id !== "mountain" || c.height > 70)
      )
        return { x: x + 0.5, y: c.height + 1, z: z + 0.5, ...c };
    }
  return null;
}
