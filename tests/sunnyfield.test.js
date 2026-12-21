import test from "node:test";
import assert from "node:assert/strict";
import {
  generateChunk,
  pindex,
  groundHeight,
  PAD,
} from "../src/world/terrain.js";
import { meshChunk } from "../src/world/mesher.js";
import { Player, occupied, raycast } from "../src/game/physics.js";
import { Game } from "../src/game/game.js";
import {
  BLOCKS,
  HEIGHT,
  ITEMS,
  RECIPES,
  inventory,
  stack,
  addItems,
  countItems,
  craft,
  matchRecipe,
  boxes,
} from "../src/data/index.js";
import { validateSave } from "../src/save/storage.js";
import { readFileSync } from "node:fs";
import { DesktopInput } from "../src/input/desktop.js";
import {
  armDistance,
  cameraPose,
  viewHit,
  viewAnimalHit,
} from "../src/render/camera-rig.js";
import {
  QUESTS,
  freshJourney,
  questStatus,
  advanceJourney,
  freshVitals,
  stepVitals,
} from "../src/game/tasks.js";
function flat() {
  const cells = new Map();
  return {
    cells,
    edits: new Map(),
    get: (x, y, z) => cells.get(`${x},${y},${z}`) ?? (y < 10 ? 3 : 0),
    set(x, y, z, c) {
      cells.set(`${x},${y},${z}`, c);
      this.edits.set(`${x},${y},${z}`, [x, y, z, c]);
      return true;
    },
    loaded: () => true,
    pump() {},
    stream() {},
    reset() {},
    top(x, z) {
      for (let y = 63; y >= 0; y--)
        if (BLOCKS[this.get(x, y, z) & 255]?.solid) return y + 1;
      return 0;
    },
  };
}
const noop = () => {};
function game() {
  const w = flat(),
    v = { burst: noop, placed: noop, target: noop, heldItem: noop },
    a = { sound: noop };
  const g = new Game(w, v, a, noop);
  g.load({ mode: "peaceful" });
  g.player.reset({ x: 0.5, y: 10, z: 3.5 });
  g.player.yaw = 0;
  g.player.pitch = 0;
  return g;
}
test("terrain is deterministic and shared chunk borders agree, including trees", () => {
  const a = generateChunk(-1, 0, 240812),
    b = generateChunk(0, 0, 240812);
  assert.deepEqual(a, generateChunk(-1, 0, 240812));
  for (let y = 0; y < HEIGHT; y++)
    for (let z = 0; z < PAD; z++) {
      assert.equal(a[pindex(17, y, z)], b[pindex(1, y, z)]);
      assert.equal(a[pindex(16, y, z)], b[pindex(0, y, z)]);
    }
});
test("spawn clearing stays walkable and transitions without an artificial wall", () => {
  assert.equal(groundHeight(2, 7, 240812), 20);
  for (let x = -8; x < 10; x++)
    assert.ok(
      Math.abs(groundHeight(x, 8, 240812) - groundHeight(x + 1, 8, 240812)) <=
        1,
    );
});
test("chunk edits override generated terrain exactly", () => {
  const a = generateChunk(0, 0, 1, [
    [2, 20, 2, 0],
    [3, 21, 2, 31],
  ]);
  assert.equal(a[pindex(3, 20, 3)], 0);
  assert.equal(a[pindex(4, 21, 3)], 31);
});
test("greedy meshing removes interior faces and merges a uniform solid slab", () => {
  const data = new Uint16Array(PAD * HEIGHT * PAD);
  for (let x = 0; x < 16; x++)
    for (let z = 0; z < 16; z++) data[pindex(x + 1, 10, z + 1)] = 3;
  const result = meshChunk(data, 0, 0);
  assert.equal(result.stats.unitFaces, 576);
  assert.equal(result.stats.quads, 6);
  assert.equal(result.layers[0].idx.length, 36);
});
test("all emitted face triangles point outward", () => {
  const d = new Uint16Array(PAD * HEIGHT * PAD);
  d[pindex(4, 10, 4)] = 3;
  const a = meshChunk(d, 0, 0).layers[0];
  for (let i = 0; i < a.idx.length; i += 3) {
    const p = a.idx.slice(i, i + 3).map((v) => v * 3);
    const x = p[0],
      y = p[1],
      z = p[2],
      ab = [0, 1, 2].map((j) => a.p[y + j] - a.p[x + j]),
      ac = [0, 1, 2].map((j) => a.p[z + j] - a.p[x + j]);
    const n = [
      ab[1] * ac[2] - ab[2] * ac[1],
      ab[2] * ac[0] - ab[0] * ac[2],
      ab[0] * ac[1] - ab[1] * ac[0],
    ];
    assert.ok(n.reduce((s, v, j) => s + v * a.n[x + j], 0) > 0);
  }
});
test("ambient occlusion darkens concave corners", () => {
  const d = new Uint16Array(PAD * HEIGHT * PAD);
  for (const [x, y, z] of [
    [3, 10, 3],
    [4, 11, 3],
    [3, 11, 4],
  ])
    d[pindex(x + 1, y, z + 1)] = 3;
  const a = meshChunk(d, 0, 0).layers[0];
  assert.ok(a.c.some((c) => c < 0.5));
});
test("gravity lands on ground and wall collisions stop a running player", () => {
  const w = flat(),
    p = new Player(w);
  p.yaw = 0;
  p.reset({ x: 0.5, y: 14, z: 0.5 });
  for (let i = 0; i < 180; i++) p.step(1 / 60, {});
  assert.equal(p.p.y, 10);
  assert.ok(p.grounded);
  for (let y = 10; y < 14; y++) w.set(2, y, 0, 3);
  for (let i = 0; i < 120; i++) p.step(1 / 60, { side: 1, run: true });
  assert.ok(p.p.x <= 1.711);
  assert.ok(!occupied(w, p.p));
});
test("jump clears a full block and lands without sinking", () => {
  const w = flat(),
    p = new Player(w);
  p.yaw = 0;
  p.reset({ x: 0.5, y: 10, z: 0.5 });
  p.step(1 / 60, {});
  let max = 10;
  for (let i = 0; i < 100; i++) {
    p.step(1 / 60, { jump: i === 0 });
    max = Math.max(max, p.p.y);
  }
  assert.ok(max > 11.2);
  assert.equal(p.p.y, 10);
});
test("slabs can be stepped onto", () => {
  const w = flat(),
    p = new Player(w);
  w.set(1, 10, 0, 29);
  p.reset({ x: 0.5, y: 10, z: 0.5 });
  p.step(1 / 60, {});
  for (let i = 0; i < 25; i++) p.step(1 / 60, { side: 1 });
  assert.ok(p.p.y >= 10.5);
  assert.ok(!occupied(w, p.p));
});
test("stairs lift the player through both half-block steps", () => {
  const w = flat(),
    p = new Player(w);
  w.set(0, 10, 0, 28);
  p.yaw = 0;
  p.reset({ x: 0.5, y: 10, z: 2.5 });
  p.step(1 / 60, {});
  for (let i = 0; i < 28; i++) p.step(1 / 60, { forward: 1 });
  assert.ok(p.p.y >= 11);
  assert.ok(!occupied(w, p.p));
});
test("sneaking prevents walking off a ledge", () => {
  const w = flat();
  for (let x = 1; x < 8; x++) for (let y = 8; y < 10; y++) w.set(x, y, 0, 0);
  const p = new Player(w);
  p.yaw = 0;
  p.reset({ x: 0.5, y: 10, z: 0.5 });
  p.step(1 / 60, {});
  for (let i = 0; i < 120; i++) p.step(1 / 60, { side: 1, sneak: true });
  assert.ok(p.p.x < 1.3);
  assert.equal(p.p.y, 10);
});
test("DDA hits correct cell and face at negative coordinates", () => {
  const w = flat();
  w.set(-2, 11, 0, 9);
  const h = raycast(w, { x: 0.5, y: 11.5, z: 0.5 }, { x: -1, y: 0, z: 0 }, 6);
  assert.equal(h.x, -2);
  assert.equal(h.id, 9);
  assert.deepEqual(h.normal, { x: 1, y: 0, z: 0 });
});
test("DDA respects actual slab geometry and water selection", () => {
  const w = flat();
  w.set(0, 10, 0, 29);
  assert.equal(
    raycast(w, { x: 0.5, y: 10.8, z: 2 }, { x: 0, y: 0, z: -1 }, 3),
    null,
  );
  w.set(0, 10, 0, 35);
  assert.equal(
    raycast(w, { x: 0.5, y: 10.5, z: 2 }, { x: 0, y: 0, z: -1 }, 3),
    null,
  );
  assert.equal(
    raycast(w, { x: 0.5, y: 10.5, z: 2 }, { x: 0, y: 0, z: -1 }, 3, true).id,
    35,
  );
});
test("door open collision rotates away from its closed plane", () => {
  assert.notDeepEqual(boxes(26), boxes(26 | 1024));
  const w = flat();
  w.set(0, 10, 0, 26);
  assert.ok(occupied(w, { x: 0.5, y: 10, z: 0.1 }));
  w.set(0, 10, 0, 26 | 1024);
  assert.ok(!occupied(w, { x: 0.5, y: 10, z: 0.1 }));
});
test("crafting progression logs to planks to bench to wooden pick works", () => {
  const s = inventory();
  addItems(s, 9, 5);
  const r = (out) => RECIPES.find((r) => r.out === out);
  for (let i = 0; i < 5; i++) assert.ok(craft(s, r(11)));
  assert.ok(craft(s, r(30)));
  assert.ok(craft(s, r(101)));
  assert.equal(craft(s, r(200), false), false);
  assert.ok(craft(s, r(200), true));
  assert.equal(countItems(s, 200), 1);
  assert.equal(countItems(s, 9), 0);
});
test("full-backpack recipe failure is atomic", () => {
  const s = Array.from({ length: 36 }, () => stack(1, 64));
  s[0] = stack(9, 64);
  const before = structuredClone(s);
  assert.equal(craft(s, RECIPES[0]), false);
  assert.deepEqual(s, before);
});
test("manual crafting accepts shifted recipes but respects station", () => {
  const s = Array(9).fill(null);
  s[8] = stack(9);
  assert.equal(matchRecipe(s, 3).out, 11);
  const t = [stack(11), null, stack(11), null];
  assert.equal(matchRecipe(t, 2).out, 101);
});
test("mining tiers prevent skipping stone and iron progression", () => {
  const g = game();
  assert.equal(g.mineTime({ id: 3 }), Infinity);
  g.slots[0] = stack(200);
  assert.ok(Number.isFinite(g.mineTime({ id: 3 })));
  assert.equal(g.mineTime({ id: 16 }), Infinity);
  g.slots[0] = stack(204);
  assert.ok(Number.isFinite(g.mineTime({ id: 16 })));
  assert.equal(g.mineTime({ id: 17 }), Infinity);
});
test("mining gives the right drops and wears tools", () => {
  const g = game();
  g.slots[0] = stack(200);
  g.world.set(0, 11, 0, 3);
  assert.ok(g.dig({ x: 0, y: 11, z: 0, id: 3, code: 3 }));
  assert.equal(countItems(g.slots, 4), 1);
  assert.equal(g.slots[0].dur, 63);
  assert.equal(g.world.get(0, 11, 0), 0);
});
test("tool durability survives cursor return and overflow drop pickup", () => {
  const g = game();
  g.give(200, 1, null, 7);
  assert.equal(g.slots.find((s) => s?.id === 200).dur, 7);
});
test("furnace consumes fuel and produces iron without losing materials", () => {
  const g = game();
  g.entities["0,10,0"] = {
    type: "furnace",
    input: stack(103, 2),
    fuel: stack(102, 1),
    output: null,
    burn: 0,
    progress: 0,
  };
  for (let i = 0; i < 330; i++) g.tick(1 / 60, {}, false);
  const e = g.entities["0,10,0"];
  assert.equal(e.output.id, 104);
  assert.equal(e.output.n, 1);
  assert.equal(e.input.n, 1);
  assert.equal(e.fuel, null);
  assert.ok(e.burn > 30);
});
test("crop matures and returns both food and seeds", () => {
  const g = game();
  g.world.set(0, 10, 0, 41);
  g.entities["0,10,0"] = { type: "growth", id: 41, due: 1 };
  g.elapsed = 2;
  g.simulateBlocks();
  assert.equal(g.world.get(0, 10, 0), 42);
  g.dig({ x: 0, y: 10, z: 0, id: 42, code: 42 });
  assert.equal(countItems(g.slots, 109), 2);
  assert.equal(countItems(g.slots, 108), 5);
});
test("sand falls and water spreads without unbounded source creation", () => {
  const g = game();
  g.modify(0, 12, 0, 5);
  g.simulateBlocks();
  assert.equal(g.world.get(0, 10, 0), 5);
  g.modify(3, 10, 3, 35);
  for (let i = 0; i < 8; i++) g.simulateBlocks();
  assert.equal(g.world.get(4, 10, 3) & 255, 35);
  assert.ok(g.world.get(4, 10, 3) >> 8 > 0);
  assert.equal(g.world.get(9, 10, 3), 0);
});
test("save roundtrip retains inventory, modified blocks and functional stations", () => {
  const g = game();
  g.give(200, 1, null, 23);
  g.modify(1, 10, 1, 32);
  g.entities["1,10,1"] = { type: "chest", slots: Array(27).fill(null) };
  g.entities["1,10,1"].slots[0] = stack(9, 17);
  const s = validateSave(JSON.parse(JSON.stringify(g.snapshot())));
  assert.equal(s.inventory.find((s) => s?.id === 200).dur, 23);
  assert.equal(s.entities["1,10,1"].slots[0].n, 17);
  assert.deepEqual(s.edits, [[1, 10, 1, 32]]);
});
test("import rejects invalid item ids, world heights and corrupt structures", () => {
  const s = game().snapshot();
  for (const change of [
    (x) => (x.inventory[0] = { id: 999, n: 1, dur: 0 }),
    (x) => (x.edits = [[0, HEIGHT, 0, 1]]),
    (x) => (x.player.y = NaN),
    (x) => (x.format = "other"),
  ]) {
    const t = structuredClone(s);
    change(t);
    assert.throws(() => validateSave(t));
  }
});
test("a held building block never acts as a mining tool", () => {
  const g = game();
  const empty = g.mineTime({ id: 9, y: 12 });
  g.slots[0] = stack(11);
  assert.equal(g.mineTime({ id: 9, y: 12 }), empty);
  g.slots[0] = stack(201);
  assert.ok(g.mineTime({ id: 9, y: 12 }) < empty);
});
test("different wood planks can be combined in recipes", () => {
  const s = inventory();
  addItems(s, 11, 2);
  addItems(s, 12, 2);
  assert.ok(
    craft(
      s,
      RECIPES.find((r) => r.out === 30),
    ),
  );
  assert.equal(countItems(s, 30), 1);
  assert.equal(countItems(s, 11) + countItems(s, 12), 0);
});
test("creative can remove placed bedrock while preserving world foundation", () => {
  const g = game();
  g.mode = "creative";
  g.world.set(0, 10, 0, 8);
  assert.ok(g.dig({ x: 0, y: 10, z: 0, id: 8, code: 8 }));
  assert.equal(g.dig({ x: 0, y: 0, z: 0, id: 8, code: 8 }), false);
});
test("growing trees wait when their solid blocks would enclose the player", () => {
  const g = game();
  g.player.reset({ x: 0.5, y: 10, z: 0.5 });
  g.world.set(0, 10, 0, 38);
  g.entities["0,10,0"] = { type: "growth", id: 38, due: 0 };
  g.elapsed = 1;
  g.simulateBlocks();
  assert.equal(g.world.get(0, 10, 0), 38);
  assert.ok(g.entities["0,10,0"].due > 1);
});
test("falling sand does not enter the player collider", () => {
  const g = game();
  g.player.reset({ x: 0.5, y: 10, z: 0.5 });
  g.modify(0, 13, 0, 5);
  for (let i = 0; i < 5; i++) g.simulateBlocks();
  assert.equal(g.world.get(0, 12, 0), 5);
  assert.equal(g.world.get(0, 11, 0), 0);
  assert.ok(!occupied(g.world, g.player.p));
});
test("a complete click between frames is buffered once and focus loss clears it", () => {
  const oldWindow = globalThis.window,
    oldDocument = globalThis.document;
  const w = new EventTarget(),
    d = new EventTarget(),
    canvas = new EventTarget();
  globalThis.window = w;
  globalThis.document = d;
  try {
    const input = new DesktopInput(canvas, { pause: noop });
    input.active = input.locked = true;
    const mouse = (type, button = 0) =>
      Object.assign(new Event(type), { button });
    canvas.dispatchEvent(mouse("mousedown"));
    w.dispatchEvent(mouse("mouseup"));
    const first = input.sample();
    assert.equal(first.primary, false);
    assert.equal(first.primaryPressed, true);
    assert.equal(input.sample().primaryPressed, false);
    canvas.dispatchEvent(mouse("mousedown"));
    w.dispatchEvent(new Event("blur"));
    assert.equal(input.sample().primaryPressed, false);
    assert.equal(input.sample().primary, false);
  } finally {
    globalThis.window = oldWindow;
    globalThis.document = oldDocument;
  }
});
test("quick mining taps have immediate feedback and accumulate progress", () => {
  const g = game(),
    actions = [],
    sounds = [];
  g.visuals.action = (h) => actions.push(h);
  g.audio.sound = (s) => sounds.push(s);
  g.world.set(0, 11, 0, 9);
  g.tick(1 / 120, { primary: false, primaryPressed: true });
  assert.equal(actions.length, 1);
  assert.equal(actions[0].id, 9);
  assert.ok(sounds.includes("chip"));
  const first = g.mine.progress;
  g.tick(0.2, {});
  assert.equal(g.mine.progress, first);
  g.tick(1 / 120, { primaryPressed: true });
  assert.ok(g.mine.progress > first);
  for (let i = 0; i < 40 && g.world.get(0, 11, 0); i++)
    g.tick(1 / 120, { primaryPressed: true });
  assert.equal(g.world.get(0, 11, 0), 0);
  assert.equal(g.journey.wood.count, 1);
});
test("empty air click swings and wrong tools explain why without destroying stone", () => {
  const g = game(),
    actions = [],
    events = [];
  g.visuals.action = (h) => actions.push(h);
  g.emit = (type, data) => events.push([type, data]);
  g.tick(0.01, { primaryPressed: true });
  assert.equal(actions.length, 1);
  assert.equal(actions[0], null);
  g.world.set(0, 11, 0, 3);
  g.tick(0.01, { primaryPressed: true });
  assert.equal(actions.length, 2);
  assert.ok(events.some(([t, s]) => t === "toast" && s.includes("镐")));
  assert.equal(g.world.get(0, 11, 0), 3);
  assert.equal(g.mine.progress, 0);
});
test("camera arm maintains its collision radius and returns to full reach in clear space", () => {
  const w = flat(),
    o = { x: 0.5, y: 11.6, z: 3.5 },
    d = { x: 0, y: 0, z: 1 };
  assert.equal(armDistance(w, o, d, 4.2), 4.2);
  w.set(0, 11, 5, 3);
  const length = armDistance(w, o, d, 4.2);
  assert.ok(length > 1.25 && length < 1.32);
  w.set(0, 11, 5, 0);
  assert.equal(armDistance(w, o, d, 4.2), 4.2);
});
test("third person targets the visible block without extending the player reach", () => {
  const g = game();
  g.world.set(0, 11, 0, 9);
  assert.equal(viewHit(g.world, g.player, "back").id, 9);
  g.world.set(0, 11, 0, 0);
  g.world.set(0, 11, -4, 9);
  assert.equal(viewHit(g.world, g.player, "back"), null);
  g.world.set(0, 11, -4, 0);
  g.world.set(0, 11, 1, 3);
  g.world.set(0, 11, 0, 9);
  assert.equal(viewHit(g.world, g.player, "back").id, 3);
  const pose = cameraPose(g.world, g.player, "front");
  assert.ok(pose.distance < 2.5);
});
test("third person can feed a crosshair animal and cannot feed through a wall", () => {
  const g = game();
  g.player.pitch = -0.25;
  const a = { x: 0.5, y: 10, z: 0.5, kind: "sheep" };
  assert.equal(viewAnimalHit(g.world, g.player, "back", [a])?.animal, a);
  g.world.set(0, 10, 2, 3);
  g.world.set(0, 11, 2, 3);
  assert.equal(viewAnimalHit(g.world, g.player, "back", [a]), null);
});
test("quest progress includes earlier actions but rewards unlock in order only once", () => {
  const g = game(),
    before = countItems(g.slots, 111);
  g.record("place", 30);
  assert.equal(questStatus(g.journey, 1), "locked");
  assert.equal(g.claimQuest("bench"), false);
  g.record("dig", 9, 4);
  assert.equal(questStatus(g.journey, 0), "complete");
  assert.equal(g.claimQuest("wood"), true);
  assert.equal(countItems(g.slots, 111), before + 2);
  assert.equal(g.claimQuest("wood"), false);
  assert.equal(countItems(g.slots, 111), before + 2);
  assert.equal(questStatus(g.journey, 1), "complete");
  assert.equal(g.claimQuest("bench"), true);
  assert.equal(countItems(g.slots, 101), 4);
  const copy = game();
  copy.load(validateSave(JSON.parse(JSON.stringify(g.snapshot()))));
  assert.equal(copy.claimQuest("wood"), false);
  assert.equal(copy.journey.bench.claimed, true);
});
test("quest rewards survive a full backpack as collectible drops", () => {
  const g = game();
  g.slots = Array.from({ length: 36 }, () => stack(1, 64));
  g.record("dig", 10, 4);
  assert.equal(g.claimQuest("wood"), true);
  assert.equal(
    g.drops.filter((d) => d.id === 111).reduce((s, d) => s + d.n, 0),
    2,
  );
  assert.equal(g.claimQuest("wood"), false);
  assert.equal(g.drops.length, 2);
});
test("all ten quest definitions can progress and be claimed through their events", () => {
  const g = game();
  for (const q of QUESTS) {
    g.record(q.event, q.items[0] || 0, q.need);
    assert.equal(g.claimQuest(q.id), true, q.id);
  }
  assert.ok(Object.values(g.journey).every((q) => q.claimed));
  const p = freshJourney({
    wood: { count: 900 },
    bench: { count: -4 },
    unknown: { claimed: true },
  });
  assert.equal(p.wood.count, 4);
  assert.equal(p.bench.count, 0);
  assert.equal(p.unknown, undefined);
});
test("hunger has measured pacing, food works without a block target, and full stomach preserves food", () => {
  const idle = freshVitals(),
    run = freshVitals();
  for (let i = 0; i < 6000; i++) {
    stepVitals(idle, 0.01);
    stepVitals(run, 0.01, { running: true });
  }
  assert.ok(Math.abs(idle.hunger - (20 - 20 / 18)) < 1e-7);
  assert.ok(run.hunger < idle.hunger);
  const g = game();
  g.mode = "survival";
  g.selected = 8;
  g.vitals.hunger = 10;
  const food = g.current().n;
  g.use();
  assert.equal(g.vitals.hunger, 14);
  assert.equal(g.current().n, food - 1);
  g.vitals.hunger = 20;
  assert.equal(g.eat(), false);
  assert.equal(g.current().n, food - 1);
});
test("starvation stops at two health and oxygen can be restored by surfacing", () => {
  const hungry = freshVitals({ health: 20, hunger: 0 });
  for (let i = 0; i < 10000; i++) stepVitals(hungry, 0.01);
  assert.equal(hungry.health, 2);
  const diver = freshVitals({ health: 20, hunger: 10 });
  for (let i = 0; i < 1100; i++) stepVitals(diver, 0.01, { underwater: true });
  assert.equal(diver.health, 20);
  for (let i = 0; i < 400; i++) stepVitals(diver, 0.01, { underwater: true });
  assert.ok(diver.health < 20);
  for (let i = 0; i < 400; i++) stepVitals(diver, 0.01);
  assert.equal(diver.air, 12);
  assert.equal(diver.drown, 0);
});
test("fall damage is survival only and resting preserves inventory, quests and world", () => {
  const g = game();
  g.mode = "survival";
  g.player.reset({ x: 0.5, y: 17, z: 3.5 });
  g.fallPeak = 17;
  for (let i = 0; i < 200; i++) g.tick(1 / 60, {});
  assert.ok(g.vitals.health < 20 && g.vitals.health > 0);
  g.give(200, 1, null, 23);
  g.record("dig", 9, 4);
  g.modify(5, 10, 0, 32);
  const slots = structuredClone(g.slots),
    journey = structuredClone(g.journey),
    edits = [...g.world.edits.values()];
  g.vitals.invulnerable = 0;
  g.hurt(30, "test");
  assert.equal(g.exhausted, true);
  const time = g.elapsed;
  g.tick(0.05, { primaryPressed: true });
  assert.equal(g.elapsed, time);
  g.restAtHome();
  assert.equal(g.exhausted, false);
  assert.equal(g.vitals.health, 20);
  assert.equal(g.vitals.hunger, 14);
  assert.deepEqual(g.slots, slots);
  assert.deepEqual(g.journey, journey);
  assert.deepEqual([...g.world.edits.values()], edits);
  g.setMode("peaceful");
  g.hurt(30, "test");
  assert.equal(g.vitals.health, 20);
});
test("inventory pauses survival needs and switching out of creative cancels flight", () => {
  const g = game();
  g.mode = "survival";
  const before = { ...g.vitals };
  for (let i = 0; i < 600; i++) g.tick(0.05, {}, false);
  assert.deepEqual(g.vitals, before);
  g.mode = "creative";
  g.player.flying = true;
  g.setMode("survival");
  assert.equal(g.player.flying, false);
});
test("the actual v1 acceptance world migrates without losing construction or inventory", () => {
  const old = JSON.parse(
    readFileSync(
      new URL("./fixtures/legacy/world-v1.json", import.meta.url),
      "utf8",
    ),
  );
  assert.equal(old.version, 1);
  const original = structuredClone(old),
    s = validateSave(old);
  assert.equal(s.version, 5);
  assert.equal(s.mapType, "classic");
  assert.equal(s.view, "first");
  assert.deepEqual(s.edits, original.edits);
  assert.deepEqual(s.inventory, original.inventory);
  assert.deepEqual(s.entities, original.entities);
  assert.equal(s.mode, original.mode);
  assert.equal(s.vitals.health, 20);
  assert.equal(s.appearance.outfit, "forest");
});
test("version two preserves avatar, perspective, survival and claimed quest state", () => {
  const g = game();
  g.mode = "survival";
  g.view = "front";
  g.appearance = { outfit: "sun", skin: 2 };
  g.vitals.health = 7;
  g.vitals.hunger = 9.5;
  g.vitals.air = 4;
  g.record("dig", 9, 4);
  g.claimQuest("wood");
  const save = validateSave(JSON.parse(JSON.stringify(g.snapshot()))),
    loaded = game();
  loaded.load(save);
  assert.equal(loaded.view, "front");
  assert.deepEqual(loaded.appearance, g.appearance);
  assert.equal(loaded.vitals.health, 7);
  assert.equal(loaded.vitals.hunger, 9.5);
  assert.equal(loaded.journey.wood.claimed, true);
  save.version = 6;
  assert.throws(() => validateSave(save));
});

import { MAP_TYPES } from "../src/data/maps.js";
import { PRIZES, prizeFor } from "../src/game/tasks.js";
import { questNavigation, nearestBlock } from "../src/game/navigation.js";
import { generateChunk as oldChunk } from "./fixtures/legacy/terrain.js";
test("classic terrain remains byte identical to the released worlds", () => {
  for (const [x, z] of [
    [0, 0],
    [-2, 1],
    [4, -3],
  ]) {
    const old = oldChunk(x, z, 240812),
      next = generateChunk(x, z, 240812);
    assert.deepEqual(next.slice(0, old.length), old);
    assert.ok(next.slice(old.length).every((v) => v === 0));
  }
});
test("four map types are distinct, deterministic, share borders and keep a safe spawn", () => {
  const signatures = new Set();
  for (const m of MAP_TYPES) {
    const a = generateChunk(-1, 0, 240812, [], m.id),
      b = generateChunk(0, 0, 240812, [], m.id);
    assert.deepEqual(a, generateChunk(-1, 0, 240812, [], m.id));
    assert.equal(groundHeight(2, 7, 240812, m.id), 20);
    for (let y = 0; y < HEIGHT; y++)
      for (let z = 0; z < PAD; z++)
        assert.equal(a[pindex(17, y, z)], b[pindex(1, y, z)], m.id);
    signatures.add(
      Array.from({ length: 16 }, (_, i) =>
        groundHeight(i * 7 - 56, 27, 240812, m.id),
      ).join(","),
    );
  }
  assert.equal(signatures.size, 4);
});
test("map and one-time surprise survive saving and cannot be rerolled", () => {
  const g = game();
  g.mapType = "islands";
  g.record("dig", 9, 4);
  const id = prizeFor(g.seed, "wood"),
    [item, n] = PRIZES[id],
    before = countItems(g.slots, item);
  assert.equal(g.claimQuest("wood"), true);
  assert.equal(countItems(g.slots, item), before + n);
  const copy = game();
  copy.load(validateSave(JSON.parse(JSON.stringify(g.snapshot()))));
  assert.equal(copy.mapType, "islands");
  assert.equal(copy.journey.wood.prize, id);
  assert.equal(copy.claimQuest("wood"), false);
  assert.equal(countItems(copy.slots, item), before + n);
});
function pool(bank = 14, ceiling = false) {
  const w = flat();
  for (let x = -12; x <= 12; x++)
    for (let z = -3; z <= 3; z++) {
      for (let y = 10; y < 14; y++) w.set(x, y, z, x < 1 ? 35 : 3);
      if (x >= 1) for (let y = 14; y < bank; y++) w.set(x, y, z, 3);
      if (ceiling) w.set(x, 15, z, 3);
    }
  return w;
}
test("swimming floats at the surface, dives and resurfaces without input jitter", () => {
  const w = pool(),
    p = new Player(w);
  p.reset({ x: -4, y: 11, z: 0.5 });
  for (let i = 0; i < 600; i++) p.step(1 / 60, {});
  assert.ok(Math.abs(p.p.y - 12.85) < 0.03);
  assert.ok(p.swimming && !p.underwater);
  for (let i = 0; i < 60; i++) p.step(1 / 60, { sneak: true });
  assert.ok(p.underwater);
  for (let i = 0; i < 180; i++) p.step(1 / 60, { up: true });
  assert.ok(!p.underwater);
  assert.ok(!occupied(w, p.p));
});
test("direction plus space climbs level and one-block banks at 30, 60 and 120 fps", () => {
  for (const fps of [30, 60, 120])
    for (const bank of [14, 15]) {
      const w = pool(bank),
        p = new Player(w);
      p.reset({ x: -2, y: 12.85, z: 0.5 });
      p.yaw = 0;
      for (let i = 0; i < fps * 3; i++) {
        p.step(1 / fps, { side: 1, up: true });
        assert.ok(!occupied(w, p.p));
      }
      assert.ok(p.p.x > 2, JSON.stringify({ fps, bank, p: p.p }));
      assert.equal(p.p.y, bank);
      assert.equal(p.swimming, false);
    }
});
test("shore assistance cannot pass a low ceiling or scale a tall wall", () => {
  for (const [height, ceiling] of [
    [18, false],
    [14, true],
  ]) {
    const w = pool(height, ceiling),
      p = new Player(w);
    p.reset({ x: -2, y: 12.85, z: 0.5 });
    p.yaw = 0;
    for (let i = 0; i < 240; i++) {
      p.step(1 / 60, { side: 1, up: true });
      assert.ok(!occupied(w, p.p));
    }
    assert.ok(p.p.x < 0.72);
  }
});
test("navigation follows the active task and offers an action when no landmark exists", () => {
  const g = game();
  let nav = questNavigation(g);
  assert.equal(nav.questId, "wood");
  assert.equal(nav.point, null);
  g.record("dig", 9, 4);
  assert.equal(questNavigation(g).ready, true);
  g.claimQuest("wood");
  g.give(9, 4);
  nav = questNavigation(g);
  assert.equal(nav.questId, "bench");
  assert.ok(nav.hint.includes("按 E"));
  assert.equal(nav.point, null);
});
test("navigation picks only an exposed loaded target and reacts to removal", () => {
  const data = new Uint16Array(16 * 64 * 16);
  const w = {
    chunks: new Map([["0,0", { cx: 0, cz: 0, data }]]),
    get: (x, y, z) =>
      x < 0 || x >= 16 || z < 0 || z >= 16
        ? 8
        : data[(y * 16 + z) * 16 + x] || 0,
  };
  data[(20 * 16 + 4) * 16 + 4] = 9;
  assert.deepEqual(nearestBlock(w, { x: 1, y: 20, z: 1 }, [9]), {
    x: 4.5,
    y: 21,
    z: 4.5,
  });
  data.fill(0);
  assert.equal(nearestBlock(w, { x: 1, y: 20, z: 1 }, [9]), null);
});

import {
  CREATURES,
  freshCreatures,
  findCreaturePath,
  visibleTo,
  bodyClear,
  updateCreatures,
} from "../src/game/creatures.js";
import {
  equipmentStats,
  incomingDamage,
  inFront,
  freshEquipment,
} from "../src/game/equipment.js";
import { SKY, skyBlocks, ridePosition } from "../src/world/sky-secret.js";
import { viewEntityHit } from "../src/render/camera-rig.js";
function mob(kind = "bramble", x = 0.5, z = 2) {
  return freshCreatures([
    { uid: "test", kind, x, y: 10, z, yaw: 0, hp: CREATURES[kind].hp },
  ])[0];
}
function fight() {
  const g = game();
  g.home = { x: 50, y: 10, z: 50 };
  g.mode = "survival";
  g.mobSpawnClock = 1e6;
  g.mobs = [mob()];
  return g;
}
function advance(g, seconds) {
  for (let i = 0; i < Math.ceil(seconds * 60); i++) {
    g.elapsed += 1 / 60;
    updateCreatures(g, 1 / 60);
  }
}
test("equipment swaps atomically, preserves durability and never changes health", () => {
  const g = game();
  g.slots[9] = { ...stack(230), dur: 70 };
  g.slots[10] = { ...stack(240), dur: 153 };
  g.vitals.health = 8;
  assert.ok(g.equipIndex(9));
  assert.equal(g.equipment.head.dur, 70);
  assert.equal(g.slots[9], null);
  assert.ok(g.equipIndex(10));
  assert.equal(g.equipment.head.id, 240);
  assert.equal(g.slots[10].dur, 70);
  g.slots.fill(null);
  g.slots = g.slots.map(() => stack(3, 64));
  assert.equal(g.unequip("head"), false);
  assert.equal(g.equipment.head.dur, 153);
  g.slots[9] = null;
  assert.ok(g.unequip("head"));
  assert.equal(g.slots[9].dur, 153);
  assert.equal(g.vitals.health, 8);
});
test("all equipment recipes produce a usable item with full durability", () => {
  for (const id of [220, 221, 222, 230, 231, 232, 240, 241, 242, 250]) {
    const r = RECIPES.find((r) => r.out === id);
    assert.ok(r, String(id));
    const slots = inventory();
    for (const [mat, n] of Object.entries(r.need)) addItems(slots, +mat, n);
    assert.ok(craft(slots, r, true));
    const s = slots.find((s) => s?.id === id);
    assert.equal(s.dur, ITEMS[id].durability);
    assert.equal(s.n, 1);
  }
});
test("armor, directional shields and hit invulnerability reduce damage without healing", () => {
  const g = fight(),
    m = g.mobs[0];
  g.equipment = freshEquipment({
    head: stack(240),
    body: stack(241),
    feet: stack(242),
    offhand: stack(250),
  });
  assert.equal(equipmentStats(g.equipment).defense, 10);
  assert.equal(incomingDamage(4, 10), 1.8);
  g.blocking = true;
  assert.ok(inFront(g.player, m));
  g.receiveCreatureHit(4, m);
  assert.equal(g.vitals.health, 19.5);
  assert.equal(g.equipment.offhand.dur, 158);
  g.receiveCreatureHit(4, m);
  assert.equal(g.vitals.health, 19.5);
  g.vitals.invulnerable = 0;
  g.player.yaw = Math.PI;
  g.receiveCreatureHit(4, m);
  assert.equal(g.vitals.health, 17.7);
  assert.equal(g.equipment.offhand.dur, 158);
  g.equipment.head.dur = 1;
  g.wearEquipment("head");
  assert.equal(g.equipment.head, null);
});
test("weapon attacks have a cooldown, friendly creatures are never harmed and drops happen once", () => {
  const g = fight(),
    m = g.mobs[0];
  g.slots[0] = stack(222);
  let h = { entity: { type: "creature", ref: m } };
  assert.ok(g.attackCreature(h));
  assert.equal(m.hp, 4);
  assert.equal(g.attackCreature(h), false);
  g.attackCooldown = 0;
  assert.ok(g.attackCreature(h));
  assert.equal(m.hp, 0);
  assert.equal(g.stats.defeated, 1);
  const f = mob("puff");
  g.attackCooldown = 0;
  g.attackCreature({ entity: { ref: f } });
  assert.equal(f.hp, 10);
  assert.equal(g.slots[0].dur, 318);
});
test("creatures telegraph before attacking, stop in peaceful mode, and respect the home safe area", () => {
  const g = fight();
  advance(g, 0.95);
  assert.equal(g.vitals.health, 20);
  assert.ok(["alert", "chase", "windup"].includes(g.mobs[0].state));
  advance(g, 1.6);
  assert.ok(g.vitals.health < 20);
  const hp = g.vitals.health;
  g.setMode("peaceful");
  g.vitals.invulnerable = 0;
  advance(g, 4);
  assert.equal(g.vitals.health, hp);
  g.mode = "survival";
  g.home = { ...g.player.p };
  advance(g, 4);
  assert.equal(g.vitals.health, hp);
});
test("monster windups cannot hit through a newly built wall", () => {
  const g = fight(),
    m = g.mobs[0];
  m.state = "windup";
  m.stateTime = 1;
  m.z = 1.9;
  for (let x = -1; x <= 1; x++)
    for (let y = 10; y < 14; y++) g.world.set(x, y, 2, 3);
  assert.equal(
    visibleTo(g.world, { x: 0.5, y: 11, z: 1.9 }, g.player.eye()),
    false,
  );
  advance(g, 0.1);
  assert.equal(g.vitals.health, 20);
});
test("A-star routes around walls and agrees with Dijkstra shortest distances", () => {
  for (let seed = 0; seed < 8; seed++) {
    const w = flat();
    w.loaded = (x, z) => x >= -1 && x <= 9 && z >= -1 && z <= 9;
    for (let x = 0; x < 8; x++)
      for (let z = 0; z < 8; z++)
        if (
          (x * 13 + z * 7 + seed * 3) % 9 < 2 &&
          !(x === 0 && z === 0) &&
          !(x === 7 && z === 7)
        )
          for (let y = 10; y < 13; y++) w.set(x, y, z, 3);
    const a = { x: 0.5, y: 10, z: 0.5 },
      b = { x: 7.5, y: 10, z: 7.5 },
      path = findCreaturePath(w, a, b, "guardian", 500),
      reference = findCreaturePath(w, a, b, "guardian", 500, false);
    assert.equal(path.length, reference.length);
    for (const p of path) assert.ok(bodyClear(w, p.x, p.y, p.z, 0.34, 1.85));
  }
});
test("creature feet never penetrate a wall while chasing or wandering", () => {
  const g = fight();
  for (let y = 10; y < 14; y++)
    for (let x = -3; x < 4; x++) g.world.set(x, y, 0, 3);
  g.player.p.z = -2.5;
  g.mobs[0].z = 2.5;
  g.mobs[0].home.z = 2.5;
  for (let i = 0; i < 300; i++) {
    advance(g, 1 / 60);
    const m = g.mobs[0];
    assert.ok(bodyClear(g.world, m.x, m.y, m.z, 0.4, 1.05));
  }
  assert.equal(g.vitals.health, 20);
});
test("entity picking reads visible names at distance but cannot attack or read through a wall", () => {
  const g = game();
  g.player.pitch = -0.08;
  const entity = { x: 0.5, y: 10, z: -7, box: [-0.5, 0, -0.5, 0.5, 1.85, 0.5] };
  assert.ok(viewEntityHit(g.world, g.player, "first", [entity], 16));
  assert.equal(viewEntityHit(g.world, g.player, "first", [entity], 3.6), null);
  for (let y = 10; y < 13; y++) g.world.set(0, y, 0, 3);
  assert.equal(viewEntityHit(g.world, g.player, "first", [entity], 16), null);
});
test("cloud island is solid across chunk borders and preserves player edits", () => {
  for (const type of ["classic", "meadow", "islands", "highlands"]) {
    const a = generateChunk(-1, -2, 240812, [], type),
      b = generateChunk(0, -2, 240812, [], type);
    for (let y = 51; y < 60; y++)
      for (let z = 0; z < PAD; z++)
        assert.equal(a[pindex(17, y, z)], b[pindex(1, y, z)]);
    assert.equal(b[pindex(4, 54, 5)], 23);
    assert.ok(BLOCKS[63].solid);
  }
  const w = flat();
  for (const [x, y, z, id] of skyBlocks()) w.set(x, y, z, id);
  assert.equal(occupied(w, SKY.landing), false);
  assert.equal(occupied(w, { ...SKY.landing, y: 54 }), true);
  const chunk = generateChunk(0, -2, 240812, [[3, 54, -28, 0]]);
  assert.equal(chunk[pindex(4, 54, 5)], 0);
});
test("balloon ride is continuous, arrives on solid ground and mid-flight saves at a safe point", () => {
  const g = game();
  for (const [x, y, z, id] of skyBlocks()) g.world.set(x, y, z, id);
  g.startRide(true);
  const from = { ...g.player.p },
    ride = g.skyRide;
  assert.deepEqual(ridePosition(ride, 0), from);
  assert.deepEqual(ridePosition(ride, 7), SKY.landing);
  let previous = from;
  for (let i = 1; i <= 420; i++) {
    const p = ridePosition(ride, i / 60);
    assert.ok(
      Math.hypot(p.x - previous.x, p.y - previous.y, p.z - previous.z) < 1.1,
    );
    previous = p;
  }
  g.tickAdventure(3);
  const save = g.snapshot();
  assert.equal(save.player.y, from.y);
  g.tickAdventure(4.1);
  assert.equal(g.skyRide, null);
  assert.deepEqual(g.player.p, SKY.landing);
  assert.equal(g.secret.visited, true);
  g.player.p.y = 50;
  g.tickAdventure(0.01);
  assert.ok(g.player.p.y < 48);
  assert.equal(g.vitals.health, 20);
});
test("three distinct bells unlock one cloud gift and reload cannot award it twice", () => {
  const g = game();
  const interact = (entity) => {
    g.inspect = () => ({ entity, distance: 2 });
    g.useAdventure();
  };
  interact({ type: "egg" });
  assert.equal(g.secret.claimed, false);
  for (const index of [0, 0, 1])
    interact({ type: "bell", index, x: 0, y: 10, z: 0 });
  assert.equal(g.secret.bells, 3);
  interact({ type: "egg" });
  assert.equal(g.secret.claimed, false);
  interact({ type: "bell", index: 2, x: 0, y: 10, z: 0 });
  interact({ type: "egg", x: 0, y: 10, z: 0 });
  assert.equal(countItems(g.slots, 260), 1);
  assert.equal(countItems(g.slots, 261), 1);
  const s = validateSave(JSON.parse(JSON.stringify(g.snapshot())));
  g.load(s);
  interact({ type: "egg" });
  assert.equal(countItems(g.slots, 260), 1);
  g.equipment.cape = stack(260);
  assert.equal(g.fallDamage(8), 4);
});
test("new save fields migrate, sanitize invalid equipment and preserve living/dead creatures", () => {
  const g = fight();
  g.equipment.head = { ...stack(230), dur: 77 };
  g.secret = { bells: 5, claimed: false, visited: true };
  g.mobs.push(mob("guardian", 4, 4));
  g.mobs[0].hp = 0;
  g.mobs[0].respawnAt = 123;
  const s = validateSave(JSON.parse(JSON.stringify(g.snapshot())));
  g.load(s);
  assert.equal(g.equipment.head.dur, 77);
  assert.equal(g.secret.bells, 5);
  assert.equal(g.mobs[0].hp, 0);
  assert.equal(g.mobs[0].respawnAt, 123);
  assert.equal(g.mobs[1].hp, 18);
  s.version = 3;
  delete s.equipment;
  delete s.secret;
  delete s.mobs;
  validateSave(s);
  assert.equal(s.version, 5);
  assert.equal(s.equipment.head, null);
  assert.equal(s.secret.claimed, false);
  assert.deepEqual(
    freshEquipment({ head: stack(250), body: { ...stack(241), dur: 0 } }),
    freshEquipment(),
  );
});
test("cloud navigation replaces ground quests and points from bells to gift to return balloon", () => {
  const g = game();
  g.player.p = { ...SKY.landing };
  g.secret.visited = true;
  assert.match(questNavigation(g).label, /0 \/ 3/);
  g.secret.bells = 7;
  assert.equal(questNavigation(g).label, "打开星星彩蛋");
  g.secret.claimed = true;
  assert.equal(questNavigation(g).point.x, SKY.return.x);
  g.skyRide = { up: false };
  assert.equal(questNavigation(g).label, "回家的路");
});
test("construction cannot enclose creatures, cloud bells or the balloon station", () => {
  const g = game();
  g.mobs = [mob("guardian", 0.5, 0.5)];
  assert.ok(g.occupiedByAdventure(0, 10, 0, [0, 0, 0, 1, 1, 1]));
  assert.ok(!g.occupiedByAdventure(4, 10, 0, [0, 0, 0, 1, 1, 1]));
  assert.ok(g.occupiedByAdventure(7, 55, -28, [0, 0, 0, 1, 1, 1]));
});
test("building over a balloon landing cannot trap an arriving player", () => {
  const g = game();
  for (const [x, y, z, id] of skyBlocks()) g.world.set(x, y, z, id);
  for (let y = 55; y < 58; y++) g.world.set(3, y, -25, 3);
  g.startRide(true);
  assert.equal(g.skyRide.to.y, 58);
  g.tickAdventure(7.1);
  assert.ok(!occupied(g.world, g.player.p));
  assert.equal(g.player.p.y, 58);
});

test("seeded chest loot cannot return after mining and replacing a container", () => {
  const g = game(),
    key = "0,10,0";
  g.world.generatedEntities = new Map([
    [key, { type: "chest", slots: [stack(110, 3), ...Array(26).fill(null)] }],
  ]);
  g.world.cells.set(key, 32); // Unmodified generated block, not a player edit.
  assert.ok(g.dig({ x: 0, y: 10, z: 0, id: 32, code: 32 }));
  assert.equal(countItems(g.slots, 110), 3);
  g.modify(0, 10, 0, 32);
  g.useAdventure = () => false;
  g.animalHit = () => null;
  g.hit = () => ({ x: 0, y: 10, z: 0, id: 32, code: 32, distance: 2 });
  g.use();
  assert.ok(g.entities[key].slots.every((s) => s === null));
  assert.ok(g.dig({ x: 0, y: 10, z: 0, id: 32, code: 32 }));
  assert.equal(countItems(g.slots, 110), 3);
  g.modify(0, 10, 0, 31);
  g.hit = () => ({ x: 0, y: 10, z: 0, id: 31, code: 31, distance: 2 });
  g.use();
  assert.equal(g.entities[key].type, "furnace");
  assert.equal(g.entities[key].input, null);
});

test("dive posture fits one water cell without moving through the bed or flickering on release", () => {
  for (const fps of [30, 60, 120]) {
    const w = pool(),
      p = new Player(w);
    w.set(-4, 12, 0, 3);
    p.reset({ x: -3.5, y: 13, z: 0.5 });
    for (const intent of [{ run: true }, { sneak: true }, { dive: true }]) {
      let transitions = 0;
      for (let i = 0; i < fps * 3; i++) {
        const old = p.underwater;
        p.step(1 / fps, i < fps ? intent : {});
        if (old !== p.underwater) transitions++;
        assert.equal(p.p.y, 13);
        assert.ok(!occupied(w, p.p));
        if (i === fps - 1) assert.ok(p.underwater && p.eye().y < 13.88);
      }
      assert.equal(transitions, 2);
      assert.ok(!p.underwater && p.swimming);
    }
  }
});
test("creative flight changes to swimming at water contact only, with either dive key", () => {
  for (const key of [{ run: true }, { sneak: true }]) {
    const p = new Player(pool());
    p.reset({ x: -3.5, y: 14.4, z: 0.5 });
    p.flying = true;
    p.step(1 / 60, key);
    assert.ok(p.flying);
    p.p.y = 13.85;
    for (let i = 0; i < 60; i++) p.step(1 / 60, key);
    assert.ok(!p.flying && p.swimming && p.underwater);
    p.reset({ x: 3.5, y: 14, z: 0.5 });
    assert.equal(p.divePose, 0);
    assert.ok(!p.underwater);
  }
});

test("only flooded passages admit a dive, with safe reversal at 30/60/120fps", () => {
  for (const fps of [30, 60, 120])
    for (const wet of [false, true]) {
      const w = pool(),
        p = new Player(w);
      for (let x = -10; x <= 0; x++)
        for (let z = -1; z < 2; z++) {
          w.set(x, 12, z, 3);
          if (x >= -5) {
            w.set(x, 13, z, wet ? 35 : 0);
            w.set(x, 14, z, 3);
          }
        }
      p.reset({ x: -7.5, y: 13, z: 0.5 });
      p.yaw = 0;
      for (let i = 0; i < fps * 1.5; i++) {
        p.step(1 / fps, { side: 1, dive: true });
        assert.ok(!occupied(w, p.p, p.lowSwim ? 0.84 : 1.78));
      }
      if (wet) assert.ok(p.lowSwim && p.p.x > -4 && p.eye().y < 14);
      else assert.ok(!p.lowSwim && p.p.x < -5);
      for (let i = 0; i < fps * 1.6; i++) p.step(1 / fps, { side: -1 });
      assert.ok(!p.lowSwim && !p.underwater && p.p.x < -6);
    }
});

import {
  loadDrawings,
  loadSteps,
  rememberStep,
  changeStep,
  wholeDrawing,
} from "../src/game/construction.js";
import { plans, placePlan, inspectPlan } from "../src/game/plans.js";
test("history retains fifty real edits only and ignores malformed costs", () => {
  const g = game();
  for (let i = 0; i < 54; i++)
    rememberStep(g, [[i, 10, 0, 0, 11]], [{ id: 11, n: 1 }]);
  const raw = g.snapshot().buildLog;
  assert.equal(loadSteps(raw).undo.length, 50);
  assert.equal(raw.undo[0].cells[0][0], 4);
  raw.undo[49].costs[0].n = 64;
  assert.equal(loadSteps(raw).undo.length, 0);
  assert.deepEqual(loadSteps(null), { undo: [], redo: [] });
});
test("whole beds and twin doors rotate together, cost one each and reject orphaned halves", () => {
  const parts = [
    [0, 0, 0, 33],
    [0, 0, -1, 44],
    [1, 0, 0, 141],
    [1, 1, 0, 142],
    [2, 0, 0, 143],
    [2, 1, 0, 144],
    [3, 0, 0, 26],
    [3, 1, 0, 43],
  ];
  const plan = { title: "屋子", width: 4, depth: 2, parts };
  for (let r = 0; r < 4; r++) {
    const target = { x: 0, y: 10, z: -6, r };
    assert.ok(wholeDrawing(placePlan(plan, target)));
    const result = inspectPlan(game(), plan, target);
    assert.deepEqual(
      result.costs.map((v) => [v.id, v.n]),
      [
        [33, 1],
        [141, 1],
        [26, 1],
      ],
    );
  }
  for (let i = 0; i < parts.length; i++)
    assert.equal(
      loadDrawings([{ ...plan, parts: parts.filter((p, j) => j !== i) }])
        .length,
      0,
    );
  assert.equal(loadDrawings([plan]).length, 1);
  assert.ok(wholeDrawing(plans[2].parts));
});
test("undo is atomic if the pack is full or the cell was edited", () => {
  const g = game();
  g.world.set(0, 10, 0, 11);
  rememberStep(g, [[0, 10, 0, 0, 11]], [{ id: 11, n: 1 }]);
  g.slots.fill(stack(3, 64));
  changeStep(g, false);
  assert.equal(g.world.get(0, 10, 0), 11);
  g.slots[0] = null;
  g.world.set(0, 10, 0, 3);
  changeStep(g, false);
  assert.equal(g.slots[0], null);
  assert.equal(g.buildLog.undo.length, 1);
});

import { bedside } from "../src/game/interaction.js";
import { nextTurn } from "../src/game/wayfinder.js";
test("bedside keeps the same floor below a roof and rejects a sealed bed", () => {
  const w = flat(),
    h = { x: 0, y: 10, z: 0 },
    p = { x: 0.5, y: 10, z: 3.5 };
  w.set(0, 10, 0, 33);
  for (let x = -2; x <= 2; x++)
    for (let z = -2; z <= 2; z++) w.set(x, 13, z, 11);
  assert.deepEqual(bedside(w, h, p), { x: 0.5, y: 10, z: 1.5 });
  for (let x = -2; x <= 2; x++)
    for (let z = -2; z <= 2; z++) w.set(x, 10, z, 35);
  assert.equal(bedside(w, h, p), undefined);
});
test("a cave compass follows the L turn rather than pointing through the rock", () => {
  const start = { x: 4, z: 5 },
    corner = { x: 4, z: 0 },
    feet = { x: 0, z: 0 };
  assert.equal(nextTurn(feet, [start, corner, feet]), corner);
  assert.equal(nextTurn(corner, [start, corner]), start);
});
