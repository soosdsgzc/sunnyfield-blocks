import test from "node:test";
import assert from "node:assert/strict";
import {
  inventory,
  stack,
  matchRecipe,
  RECIPES,
  craft,
  bid,
  sortChest,
  boxes,
} from "../src/data/index.js";
import { plans, construct, inspectPlan, placePlan } from "../src/game/plans.js";
import { doorAt } from "../src/game/doorway.js";
import { generateChunk, pindex } from "../src/world/terrain.js";
import { storySites } from "../src/world/isles.js";
import { loadAtlas, saveAtlas } from "../src/game/atlas.js";
import { initWiring, circuit } from "../src/game/machines.js";
function fixture() {
  const edits = new Map(),
    noop = () => {};
  return {
    elapsed: 1,
    player: { p: { x: 0, y: 6, z: 12 } },
    mode: "peaceful",
    slots: inventory(),
    entities: {},
    town: { plots: {} },
    animals: [],
    world: {
      loaded: () => true,
      edits,
      get: (x, y, z) =>
        edits.get([x, y, z].join(","))?.[3] ?? (y === 5 ? 1 : 0),
    },
    modify(...a) {
      edits.set(a.slice(0, 3).join(","), a);
      return true;
    },
    occupiedByAdventure: () => false,
    audio: { sound: noop },
    emit: noop,
    changed: noop,
    tell: noop,
  };
}
test("P5: old worlds begin with unknown land, bad cells are ignored", () => {
  const a = loadAtlas();
  assert.equal(a.tiles.size, 0);
  a.tiles.set("s2,0", "abcdef0123456789");
  a.tiles.set("s1,0", "wrong");
  a.goal = "home";
  const b = loadAtlas(saveAtlas(a));
  assert.equal(b.tiles.size, 1);
  assert.equal(b.goal, "home");
});
test("P6: every orientation fits its door, pays once, and cannot overwrite", () => {
  for (let r = 0; r < 4; r++) {
    const plan = plans[2],
      g = fixture(),
      pos = { x: 0, y: 6, z: 0, r };
    assert.equal(construct(g, plan, pos), false);
    assert.equal(g.world.edits.size, 0);
    const { costs } = inspectPlan(g, plan, pos);
    assert.equal(costs.find((v) => v.id === 141).n, 1);
    costs.forEach((v, k) => (g.slots[k] = stack(v.id, v.n)));
    const before = structuredClone(g.slots);
    g.animals.push({ x: 0, y: 6, z: 0 });
    assert.equal(construct(g, plan, pos), false);
    assert.deepEqual(before, g.slots);
    g.animals = [];
    assert.ok(construct(g, plan, pos));
    assert.ok(g.slots.every((x) => !x));
    assert.equal(g.world.edits.size, plan.parts.length);
    for (const [x, y, z, code] of placePlan(plan, pos)) {
      const id = bid(code);
      if (id >= 141 && id <= 144)
        assert.equal(doorAt(g.world, { x, y, z, id, code }).length, 4);
    }
    assert.equal(construct(g, plan, pos), false);
  }
});
test("P6: chest retains separately worn tools", () => {
  const a = [
    { id: 113, n: 1, dur: 8 },
    stack(11, 15),
    { id: 113, n: 1, dur: 5 },
    stack(11, 53),
  ];
  assert.ok(sortChest(a));
  assert.deepEqual(
    a.map((s) => s.n),
    [64, 4, 1, 1],
  );
  assert.deepEqual(
    a.slice(2).map((s) => s.dur),
    [8, 5],
  );
});
test("P6 + P8: hand and bench recipes are reachable and distinct", () => {
  for (const r of RECIPES.filter(
    (r) => r.out === 50 || (r.out >= 128 && r.out <= 153),
  )) {
    const w = r.station === "bench" ? 3 : 2;
    const grid = Array.from({ length: w * w }, (_, i) => {
      const id = r.pattern[Math.floor(i / w)]?.[i % w];
      return id ? stack(id) : null;
    });
    assert.equal(matchRecipe(grid, w)?.out, r.out, r.name);
    assert.ok(craft(grid, r, true), r.name);
  }
});
test("P8: closing waits for players, full chests stop harvest", () => {
  const g = fixture();
  for (const a of [
    [0, 6, 0, 146],
    [1, 6, 0, 149],
    [2, 6, 0, 140 | 1024],
    [0, 6, 1, 151],
    [1, 6, 1, 32],
    [2, 6, 1, 42],
    [2, 5, 1, 40],
  ])
    g.modify(...a);
  g.entities["1,6,1"] = {
    type: "chest",
    slots: Array.from({ length: 27 }, () => stack(4, 64)),
  };
  g.player.p = { x: 2.5, y: 6, z: 0.5 };
  initWiring(g);
  circuit(g);
  assert.ok(g.world.get(2, 6, 0) & 1024);
  g.player.p.z = 4;
  g.elapsed += 3;
  circuit(g);
  assert.equal(g.world.get(2, 6, 0), 140);
  g.modify(0, 6, 0, 146 | 1024);
  g.elapsed += 3;
  circuit(g);
  assert.equal(g.world.get(2, 6, 1), 42);
  assert.equal(boxes(149).length, 0);
  assert.ok(boxes(149, true).length);
});
test("P9: old terrain unaffected, new shrines agree across boundaries, edits win", () => {
  for (const s of storySites) {
    const cx = Math.floor(s.x / 16),
      cz = Math.floor(s.z / 16),
      a = s.x - cx * 16 + 1,
      b = s.z - cz * 16 + 2;
    for (const seed of [13, 240812]) {
      const run = (x, version, edits = []) =>
        generateChunk(x, cz, seed, edits, "classic", version);
      const left = run(cx, 5),
        right = run(cx + 1, 5);
      for (let z = 0; z < 18; z++)
        for (let y = 0; y < 128; y++)
          for (let dx = 0; dx <= 1; dx++)
            assert.equal(left[pindex(16 + dx, y, z)], right[pindex(dx, y, z)]);
      const index = pindex(a, s.y + 1, b);
      assert.ok([154, 155].includes(left[index]));
      assert.ok(![154, 155].includes(run(cx, 4)[index]));
      assert.equal(run(cx, 5, [[s.x, s.y + 1, s.z + 1, 11]])[index], 11);
    }
  }
});
