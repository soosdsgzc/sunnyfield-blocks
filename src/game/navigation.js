import { on } from "./campaign.js";
import { TEXT } from "../ui/text.js";
import { SKY, nearSky } from "../world/sky-secret.js";
import { CHUNK, HEIGHT, BLOCKS, bid, countItems } from "../data/index.js";
import { QUESTS } from "./tasks.js";
// Only point to blocks in loaded terrain; hidden underground deposits are not landmarks.
export function nearestBlock(world, p, ids, radius = 36) {
  let best = null,
    score = radius * radius;
  const wanted = new Set(ids),
    low = Math.max(1, Math.floor(p.y) - 8),
    high = Math.min(HEIGHT - 1, Math.ceil(p.y) + 16);
  const inspect = (x, y, z, code) => {
    if (!wanted.has(bid(code))) return;
    const d = (x + 0.5 - p.x) ** 2 + (z + 0.5 - p.z) ** 2 + (y - p.y) ** 2;
    if (d >= score) return;
    if (
      ![
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ].some(([a, b, c]) => !BLOCKS[bid(world.get(x + a, y + b, z + c))]?.solid)
    )
      return;
    score = d;
    best = { x: x + 0.5, y: y + 1, z: z + 0.5 };
  };
  for (const c of world.chunks?.values() || []) {
    if (
      !c.data ||
      Math.hypot(c.cx * CHUNK + 8 - p.x, c.cz * CHUNK + 8 - p.z) > radius + 12
    )
      continue;
    for (let y = low; y <= high; y++)
      for (let z = 0; z < CHUNK; z++)
        for (let x = 0; x < CHUNK; x++)
          inspect(
            c.cx * CHUNK + x,
            y,
            c.cz * CHUNK + z,
            c.data[(y * CHUNK + z) * CHUNK + x],
          );
  }
  return best;
}
export function questNavigation(g) {
  if (g.town?.pin || g.atlas?.goal) return null;
  if (on(g)) return null;
  if (g.mode === "creative" || g.world?.sites?.[g.trailIndex]) return null;
  if (g.skyRide)
    return {
      label: g.skyRide.up ? TEXT.NAVIGATION_001 : TEXT.NAVIGATION_002,
      hint: TEXT.NAVIGATION_003,
      point: null,
    };
  if (
    g.secret?.visited &&
    g.player.p.y > (g.sky || SKY).y - 5 &&
    nearSky(g.player.p)
  ) {
    const island = g.sky || SKY;
    const remaining = [0, 1, 2].filter((i) => !(g.secret.bells & (1 << i)));
    if (g.secret.claimed)
      return {
        label: TEXT.NAVIGATION_004,
        hint: TEXT.NAVIGATION_005,
        point: { ...island.return, y: island.y + 3 },
      };
    if (!remaining.length)
      return {
        label: TEXT.NAVIGATION_006,
        hint: TEXT.NAVIGATION_007,
        point: { ...island.egg, y: island.y + 3 },
      };
    const index = remaining.sort(
      (a, b) =>
        Math.hypot(
          island.bells[a].x - g.player.p.x,
          island.bells[a].z - g.player.p.z,
        ) -
        Math.hypot(
          island.bells[b].x - g.player.p.x,
          island.bells[b].z - g.player.p.z,
        ),
    )[0];
    return {
      label: `云上风铃 · ${3 - remaining.length} / 3`,
      hint: TEXT.NAVIGATION_008,
      point: { ...island.bells[index], y: island.y + 3.5 },
    };
  }

  const q = QUESTS.find((q) => !g.journey[q.id].claimed);
  if (!q)
    return {
      label: TEXT.NAVIGATION_009,
      hint: TEXT.NAVIGATION_010,
      point: null,
    };
  const p = g.journey[q.id],
    base = { questId: q.id, title: q.title };
  if (p.count >= q.need)
    return {
      ...base,
      label: TEXT.NAVIGATION_011,
      hint: TEXT.NAVIGATION_012,
      point: null,
      ready: true,
    };
  const have = (ids) => ids.some((id) => countItems(g.slots, id) > 0),
    find = (ids, label, hint) => {
      const point = nearestBlock(g.world, g.player.p, ids);
      return {
        ...base,
        label: point ? label : TEXT.NAVIGATION_013,
        hint: point ? hint : TEXT.NAVIGATION_014,
        point,
      };
    },
    help = (label, hint) => ({ ...base, label, hint, point: null }),
    home = () => ({
      ...base,
      label: TEXT.NAVIGATION_015,
      hint: q.hint,
      point: { ...g.home },
    });
  switch (q.id) {
    case "wood":
      return find([9, 10, 55, 56], TEXT.NAVIGATION_016, TEXT.NAVIGATION_017);
    case "bench":
      return have([30])
        ? home()
        : have([9, 10, 11, 12, 55, 56])
          ? help(TEXT.NAVIGATION_018, TEXT.NAVIGATION_019)
          : find([9, 10, 55, 56], TEXT.NAVIGATION_020, TEXT.NAVIGATION_021);
    case "pick":
      return find([30], TEXT.NAVIGATION_022, TEXT.NAVIGATION_023);
    case "stone":
      return have([200, 204, 208])
        ? find([3, 4], TEXT.NAVIGATION_024, TEXT.NAVIGATION_025)
        : help(TEXT.NAVIGATION_026, TEXT.NAVIGATION_027);
    case "furnace":
      return have([31])
        ? home()
        : find([30], TEXT.NAVIGATION_028, TEXT.NAVIGATION_029);
    case "iron":
      return find([31], TEXT.NAVIGATION_030, TEXT.NAVIGATION_031);
    case "garden":
      return have([203, 207, 211])
        ? find([1, 2, 40], TEXT.NAVIGATION_032, TEXT.NAVIGATION_033)
        : help(TEXT.NAVIGATION_034, TEXT.NAVIGATION_035);
    case "home":
      return have([33])
        ? home()
        : find([33, 44, 30], TEXT.NAVIGATION_036, TEXT.NAVIGATION_037);
    case "friends": {
      const a = g.animals
        .filter((a) => g.world.loaded(Math.floor(a.x), Math.floor(a.z)))
        .sort(
          (a, b) =>
            Math.hypot(a.x - g.player.p.x, a.z - g.player.p.z) -
            Math.hypot(b.x - g.player.p.x, b.z - g.player.p.z),
        )[0];
      return a
        ? {
            ...base,
            label: TEXT.NAVIGATION_038,
            hint: TEXT.NAVIGATION_039,
            point: { x: a.x, y: a.y + 1.1, z: a.z },
          }
        : help(TEXT.NAVIGATION_040, TEXT.NAVIGATION_041);
    }
    case "village":
    case "ruins": {
      const types = q.id === "village" ? ["village"] : ["mine", "treasure"];
      const site = [...(g.world.features?.values() || [])]
        .filter(
          (f) =>
            types.includes(f.type) && !g.exploration.structures.includes(f.id),
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x - g.player.p.x, a.z - g.player.p.z) -
            Math.hypot(b.x - g.player.p.x, b.z - g.player.p.z),
        )[0];
      return site
        ? {
            ...base,
            label: site.name,
            hint: q.hint,
            point: { x: site.x + 0.5, y: site.y + 2, z: site.z + 0.5 },
          }
        : help(q.title, q.hint);
    }
    case "biomes":
      return help(q.title, q.hint);
    default:
      return home();
  }
}
