import { hash } from "./noise.js";
import { baseColumn, smooth } from "./biomes.js";
const villageCache = new Map();
export const caveFloor = (x, z, seed) =>
  8 + Math.floor(baseNoise(x / 150, z / 150, seed + 809) * 5);
import { noise as baseNoise } from "./noise.js";

export function villageAt(gx, gz, seed, map = "classic", sample = baseColumn) {
  const key = `${sample === baseColumn ? 2 : 3}/${gx},${gz}/${seed}/${map}`;
  if (villageCache.has(key)) return villageCache.get(key);
  const starter = gx === 0 && gz === 0;
  const x = starter
      ? 64
      : gx * 256 + 64 + Math.floor(hash(gx, gz, seed + 811) * 70),
    z = starter
      ? 48
      : gz * 256 + 48 + Math.floor(hash(gx, gz, seed + 812) * 70);
  const col = sample(x, z, seed, map);
  if (
    (!starter && hash(gx, gz, seed + 815) < 0.16) ||
    !["meadow", "desert"].includes(col.biome) ||
    col.height < (sample === baseColumn ? 18 : 72)
  ) {
    villageCache.set(key, null);
    return null;
  }
  const count = 3 + Math.floor(hash(gx, gz, seed + 817) * 4),
    houses = [];
  const slots = [
    [-18, -16],
    [0, -20],
    [18, -16],
    [-18, 17],
    [0, 21],
    [18, 17],
  ];
  for (let i = 0; i < count; i++)
    houses.push({ x: x + slots[i][0], z: z + slots[i][1], variant: i % 3 });
  const v = {
    id: `village:${gx},${gz}`,
    type: "village",
    name: col.biome === "desert" ? "砂铃小镇" : "蜜窗小镇",
    biome: col.biome,
    x,
    y: col.height,
    z,
    radius: 43,
    houses,
  };
  villageCache.set(key, v);
  if (villageCache.size > 512)
    villageCache.delete(villageCache.keys().next().value);
  return v;
}
export function villagesNear(cx, cz, seed, map, sample = baseColumn) {
  const out = [],
    x = cx * 16,
    z = cz * 16;
  for (
    let gz = Math.floor((z - 112) / 256);
    gz <= Math.floor((z + 64) / 256);
    gz++
  )
    for (
      let gx = Math.floor((x - 128) / 256);
      gx <= Math.floor((x + 64) / 256);
      gx++
    ) {
      const v = villageAt(gx, gz, seed, map, sample);
      if (v && Math.abs(v.x - x - 8) < 64 && Math.abs(v.z - z - 8) < 64)
        out.push(v);
    }
  return out;
}
export function flattenVillage(height, x, z, villages) {
  for (const v of villages) {
    const d = Math.hypot(x - v.x, z - v.z),
      t = 1 - smooth(32, 46, d);
    height = height * (1 - t) + v.y * t;
  }
  return Math.floor(height);
}
export function undergroundNear(cx, cz, seed) {
  const out = [],
    x = cx * 16,
    z = cz * 16;
  for (
    let gz = Math.floor((z - 70) / 96);
    gz <= Math.floor((z + 30) / 96);
    gz++
  )
    for (
      let gx = Math.floor((x - 70) / 96);
      gx <= Math.floor((x + 30) / 96);
      gx++
    ) {
      const sx = gx * 96 + 48,
        sz = gz * 96 + 48;
      if (Math.abs(sx - x - 8) > 38 || Math.abs(sz - z - 8) > 38) continue;
      const mine = hash(gx, gz, seed + 823) > 0.48;
      out.push({
        id: `${mine ? "mine" : "treasure"}:${gx},${gz}`,
        type: mine ? "mine" : "treasure",
        name: mine ? "灯穗旧矿道" : "晴纹藏宝室",
        x: sx,
        y: caveFloor(sx, sz, seed),
        z: sz,
        radius: mine ? 22 : 9,
      });
    }
  return out;
}
export function caveEntrancesNear(cx, cz, seed, map, villages = []) {
  const out = [],
    x = cx * 16,
    z = cz * 16;
  for (
    let gz = Math.floor((z - 64) / 96);
    gz <= Math.floor((z + 40) / 96);
    gz++
  )
    for (
      let gx = Math.floor((x - 112) / 96);
      gx <= Math.floor((x + 40) / 96);
      gx++
    ) {
      if (hash(gx, gz, seed + 831) < 0.28) continue;
      const sx = gx * 96 + 48,
        sz = gz * 96 + 48,
        ex = sx + 48,
        ez = sz,
        c = baseColumn(ex, ez, seed, map);
      if (
        c.height > 44 ||
        c.height < 18 ||
        Math.hypot(ex, ez) < 24 ||
        villagesNear(Math.floor(ex / 16), Math.floor(ez / 16), seed, map).some(
          (v) => Math.hypot(v.x - ex, v.z - ez) < 46,
        )
      )
        continue;
      if (ex < x - 4 || sx > x + 20 || Math.abs(ez - z - 8) > 14) continue;
      out.push({
        id: `cave:${gx},${gz}`,
        type: "cave",
        name: "萤晶回廊入口",
        x: ex,
        y: c.height + 1,
        z: ez,
        startX: sx,
        floor: caveFloor(sx, sz, seed),
        radius: 5,
      });
    }
  return out;
}

function room(put, h, y, desert, entities) {
  const wall = desert ? 21 : 11,
    trim = desert ? 19 : 9,
    roof = desert ? 21 : 11;
  for (let dz = -3; dz <= 3; dz++)
    for (let dx = -3; dx <= 3; dx++) {
      put(h.x + dx, y, h.z + dz, desert ? 21 : 11);
      for (let dy = 1; dy <= 4; dy++)
        put(
          h.x + dx,
          y + dy,
          h.z + dz,
          Math.abs(dx) === 3 || Math.abs(dz) === 3
            ? Math.abs(dx) === 3 && Math.abs(dz) === 3
              ? trim
              : wall
            : 0,
        );
      for (let dy = 5; dy <= 7; dy++)
        put(
          h.x + dx,
          y + dy,
          h.z + dz,
          dy === 5 + Math.max(0, 2 - Math.abs(dx))
            ? roof
            : Math.abs(dz) === 3 && dy < 5 + Math.max(0, 2 - Math.abs(dx))
              ? wall
              : 0,
        );
    }
  for (const side of [-1, 1])
    for (let dx = -1; dx <= 1; dx++) {
      put(h.x + dx, y + 2, h.z + side * 3, 18);
      put(h.x + side * 3, y + 2, h.z + dx, 18);
    }
  put(h.x, y + 1, h.z + 3, 26);
  put(h.x, y + 2, h.z + 3, 43);
  put(h.x - 1, y + 1, h.z, 33);
  put(h.x - 1, y + 1, h.z - 1, 44);
  put(h.x + 2, y + 1, h.z - 1, 32);
  put(h.x + 2, y + 1, h.z + 1, 34);
  entities[`${h.x + 2},${y + 1},${h.z - 1}`] = {
    type: "chest",
    slots: loot([
      [110, 3],
      [108, 5],
      [34, 4],
      [101, 3],
    ]),
  };
}
function loot(items) {
  const slots = Array(27).fill(null);
  items.forEach(
    ([id, n], i) => (slots[i] = { id, n, dur: id === 200 ? 64 : 0 }),
  );
  return slots;
}
export function buildStructures(put, features, entities) {
  for (const s of features) {
    if (s.type === "village") {
      const desert = s.biome === "desert";
      for (let dz = -28; dz <= 28; dz++)
        for (let dx = -28; dx <= 28; dx++)
          if (Math.abs(dx) < 2 || Math.abs(dz) < 2)
            put(s.x + dx, s.y, s.z + dz, desert ? 21 : 6);
      for (const h of s.houses) room(put, h, s.y, desert, entities);
      // A covered well, a shared garden, and paths to every doorway.
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++)
          put(
            s.x + dx,
            s.y,
            s.z + dz,
            Math.abs(dx) === 2 || Math.abs(dz) === 2 ? 20 : 35,
          );
      for (const dx of [-2, 2])
        for (const dz of [-2, 2]) {
          for (let dy = 1; dy <= 3; dy++) put(s.x + dx, s.y + dy, s.z + dz, 27);
        }
      for (let dz = -3; dz <= 3; dz++)
        for (let dx = -3; dx <= 3; dx++)
          put(s.x + dx, s.y + 4, s.z + dz, desert ? 21 : 11);
      for (let dx = -6; dx <= 6; dx++)
        for (let dz = -3; dz <= 3; dz++) {
          const x = s.x + dx,
            z = s.z + 30 + dz;
          put(x, s.y, z, dx === 0 ? 35 : 40);
          if (dx !== 0) put(x, s.y + 1, z, 42);
        }
      for (const h of s.houses) {
        const from = h.z + 4,
          dir = Math.sign(s.z - from);
        for (let z = from; z !== s.z; z += dir)
          for (let dx = -1; dx <= 1; dx++)
            put(h.x + dx, s.y, z, desert ? 21 : 6);
      }
    } else if (s.type === "mine") {
      for (let d = -22; d <= 22; d++)
        for (let side = -1; side <= 1; side++)
          for (let dy = 1; dy <= 4; dy++) {
            put(s.x + d, s.y + dy, s.z + side, 0);
            put(s.x + side, s.y + dy, s.z + d, 0);
          }
      for (let d = -21; d <= 21; d++) {
        put(s.x + d, s.y, s.z, 11);
        put(s.x, s.y, s.z + d, 11);
        put(s.x + d, s.y + 1, s.z, 50 | 256);
        put(s.x, s.y + 1, s.z + d, 50);
        if (d % 6 === 0)
          for (const axis of [0, 1]) {
            for (const side of [-2, 2])
              for (let dy = 1; dy <= 3; dy++)
                put(
                  s.x + (axis ? side : d),
                  s.y + dy,
                  s.z + (axis ? d : side),
                  9,
                );
            for (let side = -2; side <= 2; side++)
              put(
                s.x + (axis ? side : d),
                s.y + 4,
                s.z + (axis ? d : side),
                11,
              );
            put(s.x + (axis ? 1 : d), s.y + 1, s.z + (axis ? d : 1), 34);
          }
      }
      put(s.x + 1, s.y + 1, s.z + 8, 32);
      entities[`${s.x + 1},${s.y + 1},${s.z + 8}`] = {
        type: "chest",
        slots: loot([
          [103, 4],
          [102, 6],
          [200, 1],
          [34, 8],
        ]),
      };
    } else if (s.type === "treasure") {
      for (let dz = -4; dz <= 4; dz++)
        for (let dx = -4; dx <= 4; dx++)
          for (let dy = 0; dy <= 5; dy++)
            put(
              s.x + dx,
              s.y + dy,
              s.z + dz,
              dy === 0 || dy === 5 || Math.abs(dx) === 4 || Math.abs(dz) === 4
                ? 20
                : 0,
            );
      for (const sign of [-1, 1])
        for (let dx = -1; dx <= 1; dx++)
          for (let dy = 1; dy <= 3; dy++)
            put(s.x + dx, s.y + dy, s.z + sign * 4, 0);
      for (const dx of [-3, 3]) {
        put(s.x + dx, s.y + 1, s.z - 3, 34);
        put(s.x + dx, s.y + 1, s.z + 3, 51);
      }
      put(s.x, s.y + 1, s.z, 32);
      entities[`${s.x},${s.y + 1},${s.z}`] = {
        type: "chest",
        slots: loot([
          [105, 3],
          [104, 2],
          [23, 8],
          [110, 3],
        ]),
      };
    }
  }
}
