import { landscape, towns } from "./regions.js";
import { hash } from "./noise.js";
import { smooth } from "./biomes.js";
// Only workers call these routines. Reuse one compact layout per worker and seed.
let cache;
export function atlasFor(seed, map) {
  if (cache?.seed === seed && cache.map === map) return cache.sites;
  const sites = [];
  for (const [i, region] of [
    "meadow",
    "desert",
    "jungle",
    "mountain",
  ].entries()) {
    let best,
      score = -Infinity;
    for (let j = 0; j < 40; j++) {
      const x = (Math.floor(hash(i, j, seed + 981) * 17) - 8) * 16;
      const z =
        -[160, 448, 736, 1088][i] +
        (Math.floor(hash(j, i, seed + 931) * 5) - 2) * 16;
      // Leave the excavated ramps and the center of each village untouched.
      if (Math.abs(z + 96 - 192 * Math.round((z + 96) / 192)) <= 32) continue;
      const col = landscape(x, z, seed, map);
      if (
        col.biome !== region ||
        towns(x / 16, z / 16, seed, map).some(
          (v) => Math.hypot(v.x - x, v.z - z) < 72,
        )
      )
        continue;
      const y = Math.max(72, Math.min(108, col.height));
      const slope = Math.abs(y - landscape(x, z + 14, seed, map).height);
      const rank =
        hash(j, i, seed + 893) -
        slope * 0.15 -
        (col.height < 72 ? 5 : 0) +
        (i === 3 ? Math.min(108, col.height) * 0.5 : 0);
      if (rank > score) {
        score = rank;
        best = { x, y, z };
      }
    }
    const at = best || {
      x: 0,
      z: -[160, 448, 736, 1088][i],
      y: [74, 80, 80, 105][i],
    };
    sites.push({
      ...at,
      id: "sanctuary:" + i + ",0",
      type: "sanctuary",
      index: i,
      radius: 13,
      name: ["点点伞屋", "日轮沙殿", "青翼藤庭", "霜冠遗城"][i],
    });
  }
  // Shared deep hall on the first marked stair route. Either branch is walkable.
  const branch = hash(11, 4, seed) > 0.5 ? -1 : 1;
  sites.push({
    id: "sanctuary:4,0",
    type: "sanctuary",
    index: 4,
    x: -96,
    y: 4,
    z: -96 + 48 * branch,
    radius: 12,
    name: "紫曜鸣晶殿",
  });
  const peak = sites[3];
  sites.push({
    id: "aerie:0,0",
    type: "aerie",
    index: 5,
    x: peak.x,
    y: 120,
    z: peak.z - 29,
    radius: 8,
    name: "流云星环",
  });
  cache = { seed, map, sites };
  return sites;
}
export function grade(c, x, z, sites) {
  for (const s of sites) {
    if (s.index >= 4) continue;
    const r = Math.max(Math.abs(x - s.x), Math.abs(z - s.z));
    if (r >= 22) continue;
    c.height = Math.round(s.y + (c.height - s.y) * smooth(12, 22, r));
    if (s.index === 3 && r <= 13) c.surface = 45;
  }
}
const abs = Math.abs;
export function buildLandmark(s, ox, oz, put, entities) {
  const { x, y, z, index: i } = s;
  const B = (a, b, c, id) => put(x + a, y + b, z + c, id);
  const post = (a, c, b, h, id) => {
    for (let j = b; j <= h; j++) B(a, j, c, id);
  };
  const band = (a, c, b, h, id) => {
    for (let j = 1; j <= h; j++) B(a, b + j, c, j === 1 || j === h ? 96 : id);
  };
  const spans = (r, fn) => {
    for (let a = Math.max(-r, ox - x); a <= Math.min(r, ox + 17 - x); a++)
      for (let c = Math.max(-r, oz - z); c <= Math.min(r, oz + 17 - z); c++)
        fn(a, c, Math.max(abs(a), abs(c)), a * a + c * c);
  };
  if (i === 4) {
    // Clear a vaulted hall with four exits onto the existing deep tunnel network.
    spans(15, (a, c, r, d) => {
      if (d > 210) return;
      const h = 17 - Math.floor(d / 32);
      post(a, c, 1, h, 0);
      B(
        a,
        0,
        c,
        r === 10 || r === 5 || abs(a) === 2 || abs(c) === 2 ? 100 : 58,
      );
      if (d > 177 && Math.min(abs(a), abs(c)) > 3) post(a, c, 1, h, 99);
      if ((abs(a) === 7 && abs(c) === 7) || (abs(a) === 10 && abs(c) === 4)) {
        post(a, c, 1, 8, 99);
        post(a, c, 9, 11, 100);
        B(a, 12, c, 57);
      }
      if (r <= 2 && abs(a) + abs(c) <= 3) {
        const t = abs(a) + abs(c);
        post(a, c, 4 + t, 10 - t, t === 2 ? 60 : 100);
      }
      if (r === 4 && a * c === 0) {
        B(a, 1, c, 99);
        B(a, 2, c, 57);
      }
      if (r === 8 && abs(a) + abs(c) === 9) B(a, 1, c, 57);
      if (abs(a) === 7 && abs(c) === 5) {
        post(a, c, 1, 3, 99);
        B(a, 4, c, 100);
      }
      if ((abs(a) === 6 || abs(a) === 8) && abs(c) === 5) B(a, 4, c, 99);
      if (abs(a) === 5 && abs(c) === 8) post(a, c, h - 3, h, 100);
    });
  } else if (i === 5) {
    spans(8, (a, c, r, d) => {
      if (d > 57) return;
      // Full air gap below the floating ruin, even on a high ridge.
      post(a, c, -9, 7, 0);
      post(a, c, -4 + Math.floor(d / 16), -1, 97);
      B(a, 0, c, (d > 24 && d < 42) || !a || !c ? 96 : 45);
      if (d >= 42 && d < 57) B(a, 1, c, 97);
      if (abs(a) === 4 && abs(c) === 4) band(a, c, 0, c < 0 ? 6 : 3, 97);
      if (c === -4 && abs(a) <= 4) {
        B(a, 6, c, 97);
        if (abs(a) === 3) B(a, 5, c, 97);
        if (abs(a) === 2) B(a, 7, c, 97);
        if (abs(a) <= 1) B(a, 7, c, 100);
      }
      if (c === -4 && a === 0) B(a, 4, c, 96);
      if (c === -4 && (Math.abs(a) === 3 || !a)) B(a, 7, c, 100);
    });
    B(0, 0, 3, 66);
  } else {
    spans(13, (a, c, r, d) => {
      if (r > 12) return;
      post(a, c, 1, 18, 0);
      const path = abs(a) <= 1 && c >= 0;
      if (path || r <= 9)
        B(a, 0, c, path ? [11, 21, 95, 97][i] : [1, 21, 90, 45][i]);
      if (i === 0) {
        // Rounded cap with scalloped cream spots, a glowing band and little awnings.
        if (d <= 30) B(a, 0, c, 11);
        if (d >= 20 && d <= 30) {
          post(a, c, 1, 6, 93);
          if ((abs(a) <= 1 || abs(c) <= 1) && !(c > 0 && abs(a) <= 1))
            post(a, c, 2, 3, 18);
          if (c > 0 && abs(a) <= 1) post(a, c, 1, 3, 0);
        }
        for (let j = 0; j < 6; j++) {
          const r2 = [55, 66, 55, 40, 24, 9][j];
          if (d > r2) continue;
          const spot =
            ((a + 12) % 5 === 0 || (a + 11) % 5 === 0) &&
            ((c + 11) % 5 === 0 || (c + 12) % 5 === 0);
          B(a, 6 + j, c, j === 0 ? 93 : spot ? 45 : 92);
        }
        if (c === 6 && abs(a) <= 2) B(a, 4, c, 92);
        if (abs(a) === 2 && c === 6) post(a, c, 1, 3, 9);
        if (abs(a) === 6 && abs(c) === 6) {
          post(a, c, 1, 2, 93);
          B(a, 3, c, 92);
        }
        if (r === 9 && !path && (a + c) % 3 === 0) B(a, 1, c, 52);
      } else if (i === 1) {
        // A stepped solar court with an open front, two pylons and an inlaid sun.
        for (let j = 1; j <= 10; j++)
          if (
            r === 10 - Math.floor((j - 1) / 2) &&
            !(c > 0 && abs(a) <= 2 && j < 7)
          )
            B(a, j, c, j % 2 ? 21 : 94);
        if (r === 5) B(a, 10, c, a * c === 0 ? 96 : 94);
        if (c === 6 && abs(a) <= 5) post(a, c, 7, 10, 94);
        if (c === 7 && a * a <= 4)
          for (let j = 7; j <= 11; j++)
            if (a * a + (j - 9) ** 2 <= 4) B(a, j, c, !a && j === 9 ? 96 : 67);
        if (abs(a) === 4 && c === 10) {
          band(a, c, 0, 8, 94);
          B(a, 9, c, 96);
        }
        if (abs(a) === 2 && c >= 0) B(a, 0, c, 94);
        if (r === 4 && abs(a) === abs(c)) band(a, c, 0, 7, 94);
      } else if (i === 2) {
        if (r <= 8) B(a, 0, c, 95);
        if (abs(a) === 6 && abs(c) === 6) band(a, c, 0, 9, 55);
        if (abs(a) === 3 && c === 7) band(a, c, 0, 7, 95);
        if (r === 6 && c !== 6 && (a + c) % 3 !== 0) post(a, c, 1, 4, 95);
        if (r <= 8 && r >= 5) B(a, 8, c, 95);
        if (r >= 6 && r <= 8) {
          B(a, 9, c, 54);
          if ((a + 3 * c) % 4 === 0) post(a, c, 5, 7, 48);
        }
        if (r === 5) B(a, 10, c, 95);
        if (c === 7 && abs(a) <= 4) B(a, 7, c, a % 3 === 0 ? 96 : 55);
        if (c === 7 && abs(a) <= 2) B(a, 10 + 2 - abs(a), c, 95);
        if ((abs(a) === 5 && abs(c) === 5) || (abs(a) === 3 && c === 10)) {
          post(a, c, 1, 2, 95);
          B(a, 3, c, 51);
        }
        if (c === 7 && a === 0) B(a, 10, c, 100);
      } else {
        const u = Math.max(abs(abs(a) - 7), abs(abs(c) - 6));
        if (u <= 2) {
          const top = c < 0 ? 13 : 9;
          if (u === 2) post(a, c, 1, top - 1, 97);
          if ((abs(a) === 7 || abs(c) === 6) && u === 2) post(a, c, 3, 5, 18);
          B(a, top, c, 45);
          if (u === 2 && (a + c) % 2) B(a, top + 1, c, 97);
          if (u === 0) {
            B(a, top + 1, c, 60);
            B(a, top + 2, c, 51);
          }
        }
        if (abs(a) <= 5 && c === -6) {
          post(a, c, 1, 5, 97);
          if (abs(a) <= 1) post(a, c, 1, 4, 18);
          B(a, 6, c, 45);
        }
        if (abs(a) <= 5 && c === 6) {
          B(a, 7, c, 97);
          B(a, 8, c, 45);
          if (abs(a) >= 4) post(a, c, 1, 6, 97);
          if (abs(a) === 3) B(a, 6, c, 97);
          if (abs(a) <= 2) B(a, 9 + 2 - abs(a), c, 45);
          if (abs(a) === 1) B(a, 9, c, 97);
          if (a === 0) B(a, 9, c, 96);
          if (abs(a) === 4) B(a, 5, c + 1, 96);
        }
        if (abs(a) === 3 && abs(c) === 3) {
          post(a, c, 1, 3, 60);
          B(a, 4, c, 51);
        }
      }
    });
    if (i === 3) B(0, 0, 2, 65);
  }
  if (i < 5) {
    // One color-coded marker per sanctuary, leaving its center free.
    B(-2, 1, 3, 98);
    B(-2, 2, 3, 96);
  }
  const a = i === 4 ? 3 : 0,
    c = i === 5 ? -2 : -3;
  B(a, 1, c, 32);
  const slots = Array(27).fill(null);
  slots[0] = { id: 110, n: 3, dur: 0 };
  slots[1] = { id: 34, n: 6, dur: 0 };
  slots[2] = { id: [92, 94, 95, 97, 99, 100][i], n: 8, dur: 0 };
  entities[[x + a, y + 1, z + c].join(",")] = { type: "chest", slots };
}

// Keep the legacy floor plan and interactive contents. V4 adds porches,
// dormers, corner lanterns and a two-light puzzle without changing older saves.
export function detailStructures(features, put) {
  for (const f of features) {
    const { x, y, z } = f;
    if (f.type === "treasure") {
      for (const dx of [-2, 2]) {
        put(x + dx, y + 1, z, 98);
        put(x + dx, y + 2, z, 61);
        for (const dz of [-2, 2]) put(x + dx, y, z + dz, 96);
      }
      put(x, y + 1, z, 64);
    } else if (f.type === "mine") {
      for (let i = -18; i <= 18; i += 6)
        for (const side of [-2, 2]) {
          put(x + i, y + 3, z + side, 98);
          put(x + side, y + 3, z + i, 98);
        }
    } else if (f.type === "village") {
      const dry = f.biome === "desert",
        ridge = dry ? 94 : 92;
      for (const h of f.houses) {
        for (let a = -4; a <= 4; a++)
          for (let b = -4; b <= 4; b++) {
            const height = 5 + Math.max(0, 3 - Math.abs(a));
            if (dry) {
              put(h.x + a, y + 5, h.z + b, 21);
              if (Math.max(Math.abs(a), Math.abs(b)) === 4 && (a + b) % 2 === 0)
                put(h.x + a, y + 6, h.z + b, 94);
              if (Math.abs(a) <= 3 && Math.abs(b) <= 3)
                for (let j = 6; j <= 7; j++) put(h.x + a, y + j, h.z + b, 0);
            } else
              put(h.x + a, y + height, h.z + b, h.variant === 2 ? 95 : ridge);
          }
        for (const side of [-1, 1]) {
          put(h.x + side * 2, y + 1, h.z + 4, dry ? 94 : 27);
          put(h.x + side * 2, y + 2, h.z + 4, 96);
          put(h.x + side * 2, y + 3, h.z + 4, dry ? 21 : 11);
        }
        if (!dry)
          for (let a = 0; a < 3; a++) put(h.x + 2, y + 6 + a, h.z - 2, 20);
      }
      for (const dx of [-2, 2])
        for (const dz of [-2, 2]) put(x + dx, y + 3, z + dz, 96);
    }
  }
}
