import { spring } from "./spring.js";
import { paintIsles } from "./isles.js";
import {
  atlasFor,
  grade,
  buildLandmark,
  detailStructures,
} from "./landmarks.js";
import { inlay, palm } from "./minerals.js";
import { approaches, ramp, hollowColumn } from "./caverns.js";
import { surfaceHeight } from "./regions.js";
import { CHUNK, HEIGHT } from "../data/index.js";
import { hash } from "./noise.js";
import { landscape, RISE, TIDE, towns } from "./regions.js";
import {
  flattenVillage,
  buildStructures,
  undergroundNear,
} from "./structures.js";
import { skyBlocks } from "./sky-secret.js";
import { tree } from "./terrain-v2.js";
import { PAD, pindex } from "./terrain-legacy.js";

const cloudIsland = skyBlocks().map(([x, y, z, b]) => [x, y + RISE, z, b]);
// Every decision is made in world coordinates. Neighboring workers independently
// produce the same cells, even in the one-block halo used by the AO mesher.
export function generateContinent(
  cx,
  cz,
  seed,
  edits = [],
  map = "classic",
  expanded = false,
  coast = false,
  scenic = false,
) {
  const ox = cx * CHUNK - 1,
    oz = cz * CHUNK - 1;
  const data = new Uint16Array(PAD * PAD * HEIGHT),
    tints = new Float32Array(PAD * PAD * 3);
  const villages = towns(cx, cz, seed, map);
  const underground = undergroundNear(cx, cz, seed).map((f) => ({
    ...f,
    y: surfaceHeight(f.x, f.z, seed, map) >= 92 ? 55 : 34,
  }));
  const entrances = approaches(cx, cz, seed, map);
  const sites = expanded ? atlasFor(seed, map) : [];
  const local = sites.filter(
    (s) => Math.abs(s.x - ox - 9) < 36 && Math.abs(s.z - oz - 9) < 36,
  );
  const features = [...villages, ...underground, ...entrances, ...local],
    entities = {};
  function put(x, y, z, code, empty = false) {
    const a = x - ox,
      b = z - oz;
    if (a < 0 || a >= PAD || b < 0 || b >= PAD || y < 0 || y >= HEIGHT) return;
    const i = pindex(a, y, b);
    if (!empty || data[i] === 0) data[i] = code;
  }
  const nearTown = (x, z, r) =>
    villages.some((v) => (v.x - x) ** 2 + (v.z - z) ** 2 < r * r);
  // Reuse sampled ground when the plant pass revisits a column.
  const columns = new Array(PAD * PAD);
  function column(x, z) {
    const localIndex =
      x >= ox && x < ox + PAD && z >= oz && z < oz + PAD
        ? (z - oz) * PAD + x - ox
        : -1;
    if (localIndex >= 0 && columns[localIndex]) return columns[localIndex];
    const c = landscape(x, z, seed, map);
    c.height = flattenVillage(c.continuousHeight, x, z, villages);
    if (local.length) grade(c, x, z, local);
    if (nearTown(x, z, 34)) c.surface = c.biome === "desert" ? 5 : 1;
    if (localIndex >= 0) columns[localIndex] = c;
    return c;
  }
  for (let b = 0; b < PAD; b++)
    for (let a = 0; a < PAD; a++) {
      const x = ox + a,
        z = oz + b,
        c = column(x, z),
        h = c.height;
      tints.set(c.tint, (b * PAD + a) * 3);
      data[pindex(a, 0, b)] = 8;
      for (let y = 1; y <= h; y++) {
        const depth = h - y;
        let id =
          depth === 0
            ? c.surface
            : depth <= 2
              ? c.surface === 5
                ? 5
                : c.surface === 1
                  ? 2
                  : 3
              : depth < 9 && c.surface === 5
                ? 21
                : 3;
        if (id === 3 && depth > 2) {
          const ore = hash(x + y * 37, z - y * 17, seed + 91);
          if (ore > 0.984 && depth > 13) id = 17;
          else if (ore > 0.951 && depth > 6) id = 16;
          else if (ore > 0.915) id = 15;
        }
        data[pindex(a, y, b)] = id;
      }
      if (
        expanded &&
        h <= TIDE - 2 &&
        c.surface === 5 &&
        hash(x >> 1, z >> 1, seed + 681) > 0.79
      )
        data[pindex(a, h, b)] = 7;
      for (let y = h + 1; y <= TIDE; y++) data[pindex(a, y, b)] = 35;
      hollowColumn(put, x, z, h, seed);
      if (
        local.some(
          (s) =>
            s.index < 4 && Math.max(Math.abs(x - s.x), Math.abs(z - s.z)) <= 12,
        )
      )
        continue;
      if (expanded && !nearTown(x, z, 39)) {
        if (c.biome === "jungle" && c.surface === 1) data[pindex(a, h, b)] = 90;
        inlay(x, z, h, c, seed, data, pindex(a, h, b));
        if (
          c.biome === "mountain" &&
          c.surface === 45 &&
          h < 116 &&
          hash(x, z, seed + 989) < 0.019
        )
          put(x, h + 1, z, 91);
      }
      if (h <= TIDE || nearTown(x, z, 39)) continue;
      const roll = hash(x, z, seed + 877);
      if (c.surface === 1 && roll > 0.961)
        put(x, h + 1, z, hash(x, z, seed) > 0.5 ? 36 : 37);
      if (c.biome === "jungle" && c.surface === 1 && roll < 0.011)
        put(x, h + 1, z, 51);
      if (c.biome === "desert" && c.surface === 5 && roll > 0.984)
        put(x, h + 1, z, 47);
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
        z = gz * 8 + Math.floor(hash(gx, gz, seed + 893) * 6);
      if (
        x < ox - 6 ||
        x > ox + PAD + 5 ||
        z < oz - 5 ||
        z > oz + PAD + 4 ||
        nearTown(x, z, 42) ||
        local.some(
          (s) =>
            s.index < 4 && Math.max(Math.abs(x - s.x), Math.abs(z - s.z)) <= 18,
        ) ||
        Math.max(Math.abs(x - 1) / 7, Math.abs(z - 8) / 6) < 1.8
      )
        continue;
      if (
        entrances.some((e) => Math.abs(e.z - z) <= 4 && Math.abs(e.x - x) < 6)
      )
        continue;
      const c = column(x, z),
        h = c.height + 1;
      if (h <= TIDE + 2) continue;
      const roll = hash(gx, gz, seed + 897);
      if (c.biome === "desert") {
        if (expanded && roll > 0.925 && c.surface === 5) palm(put, x, h, z);
        else if (roll < 0.41 && c.surface === 5) {
          const n = 3 + Math.floor(hash(x, z, seed) * 3);
          for (let i = 0; i < n; i++) put(x, h + i, z, 46);
          if (n > 3) {
            put(x + 1, h + 2, z, 46);
            put(x + 1, h + 3, z, 46);
          }
        }
      } else if (
        roll <
          (c.biome === "jungle"
            ? 0.86
            : c.biome === "mountain"
              ? 0.18
              : 0.31) &&
        c.height < 103
      )
        tree(put, x, z, h, c.biome, seed);
      if (c.biome === "jungle") {
        for (let i = 0; i < 3; i++) {
          const bx = x + 3 + i,
            bz = z + 3,
            ground = column(bx, bz).height + 1;
          if (ground <= TIDE) continue;
          const n = 4 + Math.floor(hash(bx, bz, seed) * 4);
          for (let j = 0; j < n; j++) put(bx, ground + j, bz, 49, true);
        }
      }
    }
  if (scenic) spring(ox, oz, seed, put, column, features);
  if (coast) paintIsles(ox, oz, seed, put, column, features, entities);
  buildStructures(put, features, entities);
  for (const e of entrances)
    for (let z = oz; z < oz + PAD; z++)
      for (let x = ox; x < ox + PAD; x++) ramp(put, e, x, z);
  if (Math.abs(cx) <= 1 && Math.abs(cz + 2) <= 1)
    for (const b of cloudIsland) put(...b);
  if (expanded) {
    detailStructures(features, put);
    for (const s of local) buildLandmark(s, ox, oz, put, entities);
    data.sites = sites;
  }
  for (const b of edits) put(...b);
  data.features = features;
  data.entities = entities;
  data.tints = tints;
  return data;
}
