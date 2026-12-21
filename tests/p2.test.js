import test from "node:test";
import assert from "node:assert/strict";
import { TRAIL } from "../src/data/expedition.js";
import {
  ITEMS,
  BLOCKS,
  RECIPES,
  stack,
  craft,
  bid,
} from "../src/data/index.js";
import { generateChunk, pindex } from "../src/world/terrain.js";
import { interactionMethods } from "../src/game/interaction.js";
const seed = 240812,
  chunk = (x, z, v = 4, s = seed) => generateChunk(x, z, s, [], "classic", v);
test("all five ores in actual worker input columns, previous gear required", () => {
  for (const d of TRAIL) {
    let found = 0;
    for (let cx = -1; cx <= 1; cx++) {
      const data = chunk(cx, [3, -26, -46, -67, -6][d.index]);
      found += data.filter((id) => id === d.ore).length;
    }
    assert.ok(found > 0, d.name);
    const can = (id) =>
      Number.isFinite(
        interactionMethods.mineTime.call(
          { mode: "peaceful", current: () => stack(id) },
          { id: d.ore },
        ),
      );
    assert.ok(can(d.requires));
    assert.ok(!can(d.index === 0 ? 101 : d.index === 1 ? 208 : d.requires - 1));
    assert.equal(BLOCKS[d.ore].drop, d.gem);
    for (const out of [d.pick, d.boots]) {
      const r = RECIPES.find((r) => r.out === out);
      assert.ok(r.need[d.gem] >= 3);
      const slots = Array(36).fill(null);
      Object.entries(r.need)
        .filter(([k]) => +k !== d.gem)
        .forEach(([k, v], i) => (slots[i] = stack(+k, v)));
      assert.equal(craft(slots, r, true), false);
      slots[6] = stack(d.gem, 4);
      assert.equal(craft(slots, r, false), false);
      assert.ok(craft(slots, r, true));
      assert.ok(
        slots.some((s) => s?.id === out && s.dur === ITEMS[out].durability),
      );
    }
  }
});
test("V3 saves keep their original rock, vegetation and sky", () => {
  for (const z of [0, 6, -27, -47, -65])
    assert.ok(!chunk(0, z, 3).some((id) => bid(id) >= 84));
});

import { atlasFor } from "../src/world/landmarks.js";
import { landscape } from "../src/world/regions.js";
import { PAD } from "../src/world/terrain.js";
test("one seeded destination per region, a floating ruin and five ordered craft tiers", () => {
  const a = atlasFor(seed, "classic");
  assert.notDeepEqual(a, atlasFor(7, "classic"));
  assert.deepEqual(a, atlasFor(seed, "classic"));
  for (const map of ["classic", "highlands", "meadow", "islands"])
    for (const k of [1, 4, 565, seed, -789, 20987]) {
      const sites = atlasFor(k, map);
      assert.equal(sites.length, 6);
      for (const [i, s] of sites.entries()) {
        if (i < 4)
          assert.equal(landscape(s.x, s.z, k, map).biome, TRAIL[i].region);
        else if (i === 4)
          assert.ok(landscape(s.x, s.z, k, map).height - s.y >= 60);
        else assert.ok(s.y > sites[3].y + 8);
      }
    }
});
test("cross-chunk landmarks, rail crossing, puzzle room and village agree in both halo columns", () => {
  const store = new Map();
  const fetch = (x, z) => {
    const key = x + "," + z;
    if (!store.has(key)) store.set(key, chunk(x, z));
    return store.get(key);
  };
  const places = [
    ...atlasFor(seed, "classic"),
    { x: 64, z: 48 },
    { x: 48, z: 48 },
    { x: -48, z: -48 },
    { x: 126, z: -462 },
  ];
  for (const { x, z } of places) {
    const X = Math.floor(x / 16),
      Z = Math.floor(z / 16);
    for (let a = X - 1; a <= X; a++)
      for (let b = Z - 1; b <= Z; b++) {
        const A = fetch(a, b);
        for (const axis of [0, 1]) {
          const B = fetch(a + 1 - axis, b + axis);
          for (let j = 0; j < 2; j++)
            for (let n = 0; n < PAD; n++)
              for (let y = 0; y < 128; y++) {
                const u = A[axis ? pindex(n, y, 16 + j) : pindex(16 + j, y, n)],
                  v = B[axis ? pindex(n, y, j) : pindex(j, y, n)];
                if (u !== v)
                  assert.fail(
                    JSON.stringify({ x, z, a, b, axis, j, n, y, u, v }),
                  );
              }
        }
      }
  }
});
test("all five courts leave a walkable entrance, and player edits override generated blocks", () => {
  for (const s of atlasFor(seed, "classic")) {
    const c = chunk(s.x / 16, Math.floor(s.z / 16)),
      i = pindex(1, s.y + 1, (((s.z % 16) + 16) % 16) + 1);
    assert.equal(c[i], 0, s.name);
    const replace = generateChunk(
      s.x / 16,
      Math.floor(s.z / 16),
      seed,
      [[s.x, s.y + 1, s.z, 11]],
      "classic",
      4,
    );
    assert.equal(replace[i], 11);
  }
});
