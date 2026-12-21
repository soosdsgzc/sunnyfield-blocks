import { skyBlocks } from "./sky-secret.js";
const CLOUD_BLOCKS = skyBlocks();
import { CHUNK, HEIGHT, SEA, hash, noise, bid } from "../data/index.js";
export const PAD = CHUNK + 2;
export const pindex = (x, y, z) => (y * PAD + z) * PAD + x;
export function groundHeight(x, z, seed, mapType = "classic") {
  let h =
    19 +
    (noise(x / 65, z / 65, seed) - 0.5) * 15 +
    (noise(x / 24, z / 24, seed + 1) - 0.5) * 6 +
    (noise(x / 8, z / 8, seed + 2) - 0.5) * 2;
  const mountain = Math.exp(-((x + 35) ** 2 + (z + 54) ** 2) / 750) * 17;
  h += mountain;
  const lake = Math.hypot((x - 21) * 0.9, z + 12);
  if (lake < 18) h = Math.min(h, 12 + lake * 0.24);
  const creek = Math.abs(x - 25 - Math.sin(z / 25) * 9);
  if (creek < 4 && z > 0) h = Math.min(h, 13 + creek * 0.55);
  if (mapType === "meadow") {
    const stream = Math.abs(x - 24 - Math.sin(z / 23) * 7);
    h =
      20 +
      (noise(x / 72, z / 72, seed) - 0.5) * 5 +
      (noise(x / 18, z / 18, seed + 1) - 0.5) * 2;
    if (stream < 5) h = Math.min(h, 13 + stream * 0.8);
  }
  if (mapType === "islands") {
    const gx = Math.round(x / 68),
      gz = Math.round(z / 68),
      cx = gx * 68 + (gx || gz ? (hash(gx, gz, seed + 3) - 0.5) * 14 : 0),
      cz = gz * 68 + (gx || gz ? (hash(gx, gz, seed + 5) - 0.5) * 14 : 0),
      r = Math.hypot(x - cx, z - cz);
    h = 10 + noise(x / 19, z / 19, seed + 2) * 3 + Math.max(0, 1 - r / 29) * 14;
  }
  if (mapType === "highlands") {
    const ridge = 1 - Math.abs(noise(x / 43, z / 43, seed + 8) * 2 - 1);
    h =
      14 +
      ridge * ridge * 24 +
      (noise(x / 15, z / 15, seed + 2) - 0.5) * 7 +
      Math.exp(-((x + 32) ** 2 + (z + 40) ** 2) / 650) * 12;
    const valley = Math.abs(x - 27 - Math.sin(z / 30) * 9);
    if (valley < 5) h = Math.min(h, 13 + valley * 0.6);
  }
  const clearing = Math.max(Math.abs(x - 1) / 7, Math.abs(z - 8) / 6);
  if (clearing < 2.8) {
    const blend = Math.max(0, Math.min(1, (2.8 - clearing) / 1.8));
    const t = blend * blend * (3 - 2 * blend);
    h = h * (1 - t) + 20 * t;
  }
  return Math.max(8, Math.min(48, Math.floor(h)));
}
export function treeBlocks(x, z, seed, kind = 9, mapType = "classic") {
  const h = groundHeight(x, z, seed, mapType) + 1,
    trunk = 4 + (hash(x, z, seed + 7) > 0.55 ? 1 : 0),
    out = [];
  for (let y = 0; y < trunk; y++) out.push([x, h + y, z, kind]);
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++)
      for (let dy = -2; dy <= 1; dy++) {
        if (dx === 0 && dz === 0 && dy < 0) continue;
        if (Math.abs(dx) + Math.abs(dz) + (dy === 1 ? 2 : 0) > 4) continue;
        out.push([x + dx, h + trunk + dy, z + dz, kind === 9 ? 13 : 14]);
      }
  return out;
}
export function generateChunk(cx, cz, seed, edits = [], mapType = "classic") {
  const data = new Uint16Array(PAD * HEIGHT * PAD),
    ox = cx * CHUNK - 1,
    oz = cz * CHUNK - 1;
  const put = (x, y, z, c, onlyAir = false) => {
    x -= ox;
    z -= oz;
    if (x < 0 || x >= PAD || z < 0 || z >= PAD || y < 0 || y >= HEIGHT) return;
    const i = pindex(x, y, z);
    if (!onlyAir || data[i] === 0) data[i] = c;
  };
  for (let lx = 0; lx < PAD; lx++)
    for (let lz = 0; lz < PAD; lz++) {
      const x = ox + lx,
        z = oz + lz,
        h = groundHeight(x, z, seed, mapType),
        beach = h <= SEA + 1;
      for (let y = 0; y <= Math.max(h, SEA); y++) {
        let id =
          y === 0
            ? 8
            : y > h
              ? 35
              : y === h
                ? beach
                  ? 5
                  : mapType === "highlands" && h >= 30
                    ? 3
                    : 1
                : y > h - 3
                  ? beach
                    ? 5
                    : 2
                  : 3;
        if (id === 3) {
          const vein = hash(x + 37 * y, z - 17 * y, seed + 91);
          if (vein > 0.981 && y < 12) id = 17;
          else if (vein > 0.946 && y < 25) id = 16;
          else if (vein > 0.9) id = 15;
          const cave = noise(x / 9 + y * 0.37, z / 9 - y * 0.27, seed + 37);
          if (
            y > 3 &&
            y < h - 3 &&
            cave > 0.76 &&
            Math.abs(noise(x / 18, z / 18, seed + 13) - y / 64) < 0.45
          )
            id = 0;
        }
        if (y === h && beach && hash(x, z, seed + 23) > 0.94) id = 7;
        if (y === h && !beach && hash(x, z, seed + 24) > 0.98) id = 6;
        data[pindex(lx, y, lz)] = id;
      }
      if (
        !beach &&
        hash(x, z, seed + 55) > (mapType === "meadow" ? 0.9 : 0.975) &&
        !(x >= -4 && x <= 6 && z >= 4 && z <= 12)
      )
        put(x, h + 1, z, hash(x, z, seed + 56) > 0.5 ? 36 : 37);
    }
  const candidates = [];
  for (
    let gx = Math.floor((ox - 3) / 5);
    gx <= Math.floor((ox + PAD + 3) / 5);
    gx++
  )
    for (
      let gz = Math.floor((oz - 3) / 5);
      gz <= Math.floor((oz + PAD + 3) / 5);
      gz++
    ) {
      if (
        hash(gx, gz, seed + 14) >
        ({ classic: 0.36, meadow: 0.16, islands: 0.22, highlands: 0.29 }[
          mapType
        ] || 0.36)
      )
        continue;
      const x = gx * 5 + Math.floor(hash(gx, gz, seed + 15) * 4),
        z = gz * 5 + Math.floor(hash(gx, gz, seed + 16) * 4);
      if (
        groundHeight(x, z, seed, mapType) <= SEA + 2 ||
        (x >= -7 && x <= 9 && z >= 1 && z <= 15)
      )
        continue;
      candidates.push([x, z, hash(gx, gz, seed + 17) > 0.7 ? 10 : 9]);
    }
  candidates.push([-4, -2, 9], [-11, 7, 10], [10, 1, 9]);
  for (const [x, z, k] of candidates)
    for (const [a, b, c, id] of treeBlocks(x, z, seed, k, mapType))
      put(a, b, c, id, id === 13 || id === 14);
  // A visible, shallow stone-and-coal outcrop provides the first mining destination.
  for (let dx = 0; dx < 4; dx++)
    for (let dz = 0; dz < 3; dz++) {
      const x = -9 - dx,
        z = -7 - dz,
        h = groundHeight(x, z, seed, mapType);
      put(x, h, z, (dx + dz) % 3 === 0 ? 15 : 3);
      if (dx > 0 && dx < 3) put(x, h + 1, z, 3);
    }
  for (const [x, y, z, c] of CLOUD_BLOCKS) put(x, y, z, c);
  for (const [x, y, z, c] of edits) put(x, y, z, c);
  return data;
}
export function interior(padded) {
  const a = new Uint16Array(CHUNK * HEIGHT * CHUNK);
  for (let y = 0; y < HEIGHT; y++)
    for (let z = 0; z < CHUNK; z++)
      for (let x = 0; x < CHUNK; x++)
        a[(y * CHUNK + z) * CHUNK + x] = padded[pindex(x + 1, y, z + 1)];
  return a;
}
export const blockIdAt = (data, x, y, z) =>
  y < 0 ? 8 : y >= HEIGHT ? 0 : bid(data[pindex(x, y, z)] || 0);
