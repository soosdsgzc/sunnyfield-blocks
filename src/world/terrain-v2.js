import { CHUNK, HEIGHT, SEA, bid } from "../data/index.js";
import { hash } from "./noise.js";
import { baseColumn, noise3 } from "./biomes.js";
import {
  villagesNear,
  flattenVillage,
  undergroundNear,
  caveEntrancesNear,
  caveFloor,
  buildStructures,
} from "./structures.js";
import { skyBlocks } from "./sky-secret.js";
const PAD = CHUNK + 2,
  index = (x, y, z) => (y * PAD + z) * PAD + x;
const clouds = skyBlocks();

export function tree(put, x, z, h, kind, seed) {
  const jungle = kind === "jungle",
    pine = kind === "mountain";
  const height = jungle
    ? 10 + Math.floor(hash(x, z, seed + 851) * 6)
    : pine
      ? 9 + Math.floor(hash(x, z, seed + 852) * 4)
      : 4 + Math.floor(hash(x, z, seed + 853) * 3);
  const log = jungle ? 55 : pine ? 56 : 9,
    leaf = jungle ? 54 : pine ? 53 : hash(x, z, seed + 855) > 0.75 ? 14 : 13;
  for (let y = 0; y < height; y++) {
    put(x, h + y, z, log);
    if (jungle) {
      put(x + 1, h + y, z, log);
      put(x, h + y, z + 1, log);
    }
  }
  const radius = jungle ? 4 : pine ? 3 : 2;
  const low = pine ? 3 : height - 3,
    high = pine ? height + 1 : height + 2;
  for (let dy = low; dy <= high; dy++) {
    const r = pine
      ? Math.max(0, Math.min(3, Math.floor((height - dy) / 2) + 1))
      : radius;
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (dx === 0 && dz === 0 && dy < height) continue;
        if (
          !pine &&
          dx * dx + dz * dz + (dy - height) ** 2 * 0.8 > (radius + 0.5) ** 2
        )
          continue;
        if (pine && Math.abs(dx) + Math.abs(dz) > r + 1) continue;
        put(x + dx, h + dy, z + dz, leaf, true);
      }
  }
  if (jungle)
    for (const [dx, dz] of [
      [-4, 0],
      [4, 1],
      [0, -4],
      [1, 4],
    ]) {
      const length = 3 + Math.floor(hash(x + dx, z + dz, seed + 857) * 5);
      for (let dy = height - 2 - length; dy <= height - 2; dy++)
        put(x + dx, h + dy, z + dz, 48, true);
    }
}
function caveAt(x, y, z, h, seed, entrances) {
  if (y < 3 || Math.hypot(x - 1, z - 8) < 17) return false;
  for (const e of entrances)
    if (x >= e.startX && x <= e.x + 1 && Math.abs(z - e.z) <= 2) {
      const floor = Math.floor(
        e.floor +
          1 +
          (e.y - e.floor - 1) * Math.max(0, Math.min(1, (x - e.startX) / 48)),
      );
      if (y >= floor && y < floor + 4) return true;
    }
  if (y > h - 3 || y > 24) return false;
  const gx = Math.round((x - 48) / 96) * 96 + 48,
    gz = Math.round((z - 48) / 96) * 96 + 48;
  const dx = x - gx,
    dz = z - gz,
    floor = caveFloor(x, z, seed),
    dy = y - floor - 2.3;
  if (Math.min(Math.abs(dx), Math.abs(dz)) > 12) return false;
  const n = noise3(x / 19, y / 12, z / 19, seed + 863),
    width = 2.05 + n * 0.95;
  const tunnel =
    (Math.min(Math.abs(dx + (n - 0.5) * 1.3), Math.abs(dz - (n - 0.5) * 1.3)) /
      width) **
      2 +
      (dy / 2.25) ** 2 <
    1;
  const chamber = (dx * dx + dz * dz) / (7 + n * 2) ** 2 + (dy / 3.5) ** 2 < 1;
  return tunnel || chamber;
}

/** All generation, plants, connected caves and cross-chunk structures run in the Worker. */
export function generateNewChunk(cx, cz, seed, edits = [], map = "classic") {
  const data = new Uint16Array(PAD * HEIGHT * PAD),
    ox = cx * CHUNK - 1,
    oz = cz * CHUNK - 1;
  const villages = villagesNear(cx, cz, seed, map);
  const underground = undergroundNear(cx, cz, seed).filter((s) =>
    [
      [0, 0],
      [-s.radius, -s.radius],
      [s.radius, s.radius],
    ].every(
      ([dx, dz]) => baseColumn(s.x + dx, s.z + dz, seed, map).height > s.y + 7,
    ),
  );
  const entrances = caveEntrancesNear(cx, cz, seed, map, villages),
    features = [...villages, ...underground, ...entrances],
    entities = {};
  const columns = new Map(),
    tints = new Float32Array(PAD * PAD * 3);
  const column = (x, z) => {
    const key = `${x},${z}`;
    if (!columns.has(key)) {
      const c = baseColumn(x, z, seed, map);
      c.height = flattenVillage(c.continuousHeight, x, z, villages);
      columns.set(key, c);
    }
    return columns.get(key);
  };
  const put = (x, y, z, code, air = false) => {
    x -= ox;
    z -= oz;
    if (x < 0 || x >= PAD || z < 0 || z >= PAD || y < 0 || y >= HEIGHT) return;
    const i = index(x, y, z);
    if (!air || !data[i]) data[i] = code;
  };
  for (let z = 0; z < PAD; z++)
    for (let x = 0; x < PAD; x++) {
      const wx = ox + x,
        wz = oz + z,
        c = column(wx, wz),
        h = c.height;
      tints.set(c.tint, (z * PAD + x) * 3);
      for (let y = 0; y <= Math.max(h, SEA); y++) {
        let id =
          y === 0
            ? 8
            : y > h
              ? 35
              : y === h
                ? c.surface
                : y > h - 3
                  ? c.surface === 5
                    ? 5
                    : c.surface === 45
                      ? 3
                      : 2
                  : 3;
        if (c.surface === 5 && y < h - 2 && y >= h - 9) id = 21;
        if (id === 3) {
          const ore = hash(wx + y * 37, wz - y * 17, seed + 91);
          if (ore > 0.985 && y < 24) id = 17;
          else if (ore > 0.948 && y < 42) id = 16;
          else if (ore > 0.91) id = 15;
        }
        if (y <= h && caveAt(wx, y, wz, h, seed, entrances)) id = 0;
        data[index(x, y, z)] = id;
      }
      if (
        !villages.some((v) => Math.hypot(v.x - wx, v.z - wz) < 39) &&
        h > SEA &&
        data[index(x, h, z)] !== 0 &&
        c.surface === 1 &&
        hash(wx, wz, seed + 877) > 0.963
      )
        put(wx, h + 1, wz, hash(wx, wz, seed) > 0.5 ? 36 : 37);
      if (
        c.biome === "desert" &&
        data[index(x, h, z)] !== 0 &&
        c.surface === 5 &&
        hash(wx, wz, seed + 879) > 0.987
      )
        put(wx, h + 1, wz, 47);
      // Luminous landmarks on cave floors; their positions are stable across all chunks.
      for (let y = 5; y < Math.min(24, h - 3); y++)
        if (
          data[index(x, y, z)] === 0 &&
          data[index(x, y - 1, z)] !== 0 &&
          hash(wx + y * 13, wz, seed + 883) > 0.94
        )
          put(wx, y, wz, hash(wx, wz, seed + 887) > 0.5 ? 51 : 52);
    }
  for (
    let gz = Math.floor((oz - 7) / 8);
    gz <= Math.floor((oz + PAD + 7) / 8);
    gz++
  )
    for (
      let gx = Math.floor((ox - 7) / 8);
      gx <= Math.floor((ox + PAD + 7) / 8);
      gx++
    ) {
      const x = gx * 8 + Math.floor(hash(gx, gz, seed + 891) * 6),
        z = gz * 8 + Math.floor(hash(gx, gz, seed + 893) * 6),
        c = column(x, z),
        h = c.height + 1;
      if (
        h <= SEA + 2 ||
        caveAt(
          x,
          h - 1,
          z,
          h - 1,
          seed,
          caveEntrancesNear(Math.floor(x / 16), Math.floor(z / 16), seed, map),
        ) ||
        Math.max(Math.abs(x - 1) / 7, Math.abs(z - 8) / 6) < 1.8 ||
        villages.some((v) => Math.hypot(v.x - x, v.z - z) < 42)
      )
        continue;
      const chance = hash(gx, gz, seed + 897);
      if (c.biome === "desert") {
        if (chance < 0.35) {
          const high = 3 + Math.floor(hash(x, z, seed) * 3);
          for (let y = 0; y < high; y++) put(x, h + y, z, 46);
          if (high > 3) {
            put(x + 1, h + 2, z, 46);
            put(x + 1, h + 3, z, 46);
          }
        }
      } else if (
        chance <
          (c.biome === "jungle"
            ? 0.84
            : c.biome === "mountain"
              ? 0.14
              : 0.35) &&
        c.surface !== 45
      )
        tree(put, x, z, h, c.biome, seed);
      if (c.biome === "jungle")
        for (let i = 0; i < 3; i++) {
          const bx = x + 3 + i,
            bz = z + 3,
            height = 4 + Math.floor(hash(bx, bz, seed) * 4),
            ground = column(bx, bz).height + 1;
          for (let dy = 0; dy < height; dy++)
            put(bx, ground + dy, bz, 49, true);
        }
    }
  buildStructures(put, features, entities);
  for (const e of entrances) {
    const x = e.x - 7,
      y = Math.floor(e.floor + 1 + ((e.y - e.floor - 1) * 41) / 48);
    put(x, y, e.z - 2, 51);
    put(x, y, e.z + 2, 52);
  }
  for (const b of clouds) put(...b);
  for (const [x, y, z, code] of edits) put(x, y, z, code);
  data.tints = tints;
  data.features = features;
  data.entities = entities;
  return data;
}
