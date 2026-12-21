import test from "node:test";
import assert from "node:assert/strict";
import { generateChunk, pindex, PAD } from "../src/world/terrain.js";
import {
  surfaceHeight,
  landscape,
  regionAt,
  locateRegion,
} from "../src/world/regions.js";
import { band, approaches } from "../src/world/caverns.js";
import { Player } from "../src/game/player.js";
import { HEIGHT, bid } from "../src/data/index.js";
import { skyAt, ridePosition } from "../src/world/sky-secret.js";
import { MAP_TYPES } from "../src/data/maps.js";

const seed = 240812;
function sample(seed, map = "classic") {
  const cache = new Map();
  return (x, y, z) => {
    const cx = Math.floor(x / 16),
      cz = Math.floor(z / 16),
      key = cx + "," + cz;
    if (!cache.has(key))
      cache.set(key, generateChunk(cx, cz, seed, [], map, 3));
    return cache.get(key)[pindex(x - cx * 16 + 1, y, z - cz * 16 + 1)] || 0;
  };
}
test("every landscape preference and seed allows all four climates in one world", () => {
  for (const { id: map } of MAP_TYPES)
    for (const s of [1, -721, seed, 11122]) {
      const get = sample(s, map);
      assert.equal(get(2, 74, 7), 1);
      assert.equal(get(2, 75, 7), 0);
      for (const id of ["meadow", "desert", "jungle", "mountain"])
        assert.ok(locateRegion(s, id, map));
      for (const [d, id] of [
        [0, "meadow"],
        [450, "desert"],
        [750, "jungle"],
        [1100, "mountain"],
      ])
        for (let a = 0; a < 6.2; a += 0.31)
          assert.equal(
            regionAt(2 + d * Math.cos(a), 7 + d * Math.sin(a), s).biome,
            id,
          );
    }
});
test("height and foliage mix continuously, with irregular region boundaries", () => {
  const edges = [];
  for (let a = 0; a < 6.2; a += 0.4) {
    let prev, edge;
    for (let d = 150; d < 1120; d++) {
      const c = landscape(Math.cos(a) * d, Math.sin(a) * d, seed);
      if (!edge && c.biome === "desert") edge = d;
      if (prev && c.biome !== prev.biome) {
        assert.ok(Math.abs(c.continuousHeight - prev.continuousHeight) < 4);
        assert.ok(c.tint.every((v, i) => Math.abs(v - prev.tint[i]) < 0.04));
      }
      prev = c;
    }
    edges.push(edge);
  }
  assert.ok(Math.max(...edges) - Math.min(...edges) > 25);
});
test("three strata connect, the marked path is walkable in both directions", () => {
  for (const map of ["classic", "meadow", "highlands", "islands"]) {
    const get = sample(seed, map),
      e = approaches(2, -6, seed, map)[0];
    const p = new Player({ get });
    p.reset({ x: e.x + 2.5, y: e.y + 1, z: e.z + 0.5 });
    p.yaw = 0;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2600; i++) {
        p.step(1 / 60, { side, run: true });
        if ((side < 0 && p.p.x < -95.5) || (side > 0 && p.p.x > 34)) break;
      }
      if (side < 0) assert.ok(p.p.x < -95 && p.p.y < 7, JSON.stringify(p.p));
      else assert.ok(p.p.x > 33 && p.p.y >= e.y, JSON.stringify(p.p));
    }
  }
});
test("light flowers, shallow mushrooms, blue lake, crystals and suspended stones in real chunks", () => {
  const get = sample(seed),
    found = new Set();
  for (let x = -109; x <= 12; x++)
    for (let z = -109; z <= -88; z++)
      for (let y = 1; y <= 64; y++) {
        const id = bid(get(x, y, z));
        if (id === 58 && get(x, y - 1, z) === 0) found.add("floating");
        found.add(id);
      }
  for (const k of [35, 51, 52, 57, 58, 59, 60, "floating"])
    assert.ok(found.has(k), String(k));
  assert.deepEqual([29, 30, 59, 60].map(band), [0, 1, 1, 2]);
});
test("V3 keeps both shared halo bands identical across tree, cave, village and peak borders", () => {
  for (const [cx, cz] of [
    [0, 0],
    [2, -6],
    [-4, -6],
    [-6, -7],
    [3, 2],
    [2, 3],
    [0, -47],
    [-1, -66],
    [2, -28],
    [33, 35],
    [50, -45],
  ]) {
    const a = generateChunk(cx, cz, seed, [], "classic", 3);
    for (const axis of [0, 1]) {
      const b = generateChunk(cx + 1 - axis, cz + axis, seed, [], "classic", 3);
      for (let n = 0; n < PAD; n++)
        for (let y = 0; y < HEIGHT; y++)
          for (let j = 0; j < 2; j++) {
            const u = a[axis ? pindex(n, y, 16 + j) : pindex(16 + j, y, n)],
              v = b[axis ? pindex(n, y, j) : pindex(j, y, n)];
            if (u !== v)
              assert.fail(JSON.stringify({ cx, cz, axis, j, n, y, u, v }));
          }
    }
  }
});
test("cloud rides and sky blocks retain their vertical clearance for both terrain datums", () => {
  const sky = skyAt(54),
    get = sample(seed);
  assert.equal(get(3, sky.y, -25), 23);
  assert.equal(get(3, sky.y - 1, -25), 63);
  for (const up of [true, false]) {
    const a = sky.landing,
      b = { x: 6.5, y: 75, z: 12.5 };
    for (let i = 0; i <= 140; i++) {
      const p = ridePosition(
        { lift: 54, from: up ? b : a, to: up ? a : b },
        i / 20,
      );
      assert.ok(p.y >= 74.99 && p.y < HEIGHT);
    }
  }
});

test("spring version protects legacy worlds, stitches the arch and replays edits last", () => {
  const make = (cx, ver, edits = []) =>
    generateChunk(cx, 8, seed, edits, "classic", ver);
  const a = make(-3, 6),
    west = make(-4, 6),
    old = make(-3, 5);
  assert.equal(
    old.features.some((f) => f.type === "spring"),
    false,
  );
  assert.equal(a[pindex(3, 84, 5)], 35);
  assert.equal(a[pindex(4, 80, 17)], 1);
  for (let y = 62; y < 100; y++)
    for (let z = 0; z < 18; z++)
      assert.equal(a[pindex(1, y, z)], west[pindex(17, y, z)]);
  assert.equal(make(-3, 6, [[-46, 84, 132, 11]])[pindex(3, 84, 5)], 11);
});

test("one block auto step respects walls, low ceilings and sneak", () => {
  function advance(height, low, sneak) {
    const w = {
      loaded: () => true,
      get: (x, y, z) =>
        y === 70 || (z <= 0 && y <= 70 + height) || (low && z === 1 && y === 73)
          ? 3
          : 0,
    };
    const p = new Player(w);
    p.reset({ x: 0.5, y: 71, z: 1.72 });
    p.autoStep = true;
    p.yaw = 0;
    for (let i = 0; i < 38; i++) p.step(1 / 60, { forward: 1, sneak });
    return p.p;
  }
  assert.ok(advance(1, false, false).y >= 72);
  for (const a of [
    [2, false, false],
    [1, true, false],
    [1, false, true],
  ]) {
    const p = advance(...a);
    assert.ok(p.z > 1.2 && p.y < 71.01);
  }
});
