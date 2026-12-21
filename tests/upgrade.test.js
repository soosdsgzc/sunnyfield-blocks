import test from "node:test";
import assert from "node:assert/strict";
import { InputRouter } from "../src/input/actions.js";
test("input adapter exposes canonical movement, look and dig without keyboard dependencies", () => {
  const adapter = {
    labels: { jump: "Space" },
    sample: () => ({
      side: 0.5,
      forward: 1,
      lookX: 4,
      lookY: -2,
      primary: true,
      primaryPressed: true,
      jump: true,
      sneak: false,
    }),
    clear() {
      this.cleared = true;
    },
    setActive(a) {
      this.active = a;
    },
  };
  const input = new InputRouter(adapter),
    i = input.sample();
  assert.deepEqual(i.move, { x: 0.5, z: 1 });
  assert.deepEqual(i.look, { x: 4, y: -2 });
  assert.equal(i.dig.pressed, true);
  assert.equal(i.jump, true);
  assert.equal(input.prompt("jump"), "跳跃 / 上浮 · Space");
  input.clear();
  assert.equal(adapter.cleared, true);
  input.setActive(true);
  assert.equal(adapter.active, true);
});

import { affectedChunks } from "../src/world/editing.js";
import { World } from "../src/world/world.js";
import { generateChunk, interior } from "../src/world/terrain.js";
test("only edge edits invalidate neighboring chunks, including diagonal AO at corners", () => {
  assert.deepEqual(affectedChunks(7, 7), ["0,0"]);
  assert.deepEqual(affectedChunks(15, 7), ["0,0", "1,0"]);
  assert.equal(affectedChunks(15, 15).length, 4);
  assert.deepEqual(affectedChunks(-1, -8), ["-1,-1", "0,-1"]);
});
test("remeshing transfers a copy of resident voxel data and never requests terrain generation", () => {
  const w = Object.create(World.prototype),
    padded = generateChunk(0, 0, 42),
    sent = [];
  Object.assign(w, {
    chunks: new Map([
      [
        "0,0",
        { cx: 0, cz: 0, rev: 0, data: interior(padded), padded, dirtyAt: 0 },
      ],
    ]),
    edits: new Map(),
    byChunk: new Map(),
    queue: new Set(),
    metrics: { generated: 0, remeshed: 0, invalidated: 0 },
    epoch: 1,
    center: [0, 0],
    workers: [
      { busy: false, worker: { postMessage: (job) => sent.push(job) } },
    ],
    changed: 0,
  });
  assert.equal(w.set(7, 30, 7, 11), true);
  assert.equal(w.metrics.invalidated, 1);
  w.chunks.get("0,0").dirtyAt = -100;
  w.pump();
  assert.equal(sent[0].kind, "remesh");
  assert.notEqual(sent[0].padded, padded);
  assert.deepEqual(sent[0].padded, padded);
  assert.equal(w.metrics.generated, 0);
  assert.equal(w.metrics.remeshed, 1);
  assert.equal(w.get(7, 30, 7) & 255, 11);
});

import {
  QualityMonitor,
  QUALITY,
  shadowInterval,
} from "../src/render/performance.js";
test("sustained sub-30 fps downgrades once, with cooldown; high quality retains 8 chunks", () => {
  const q = new QualityMonitor();
  let changed = [];
  for (let i = 0; i < 200; i++) {
    const r = q.sample(40, i * 40, "high");
    if (r) changed.push(r);
  }
  assert.deepEqual(changed, ["medium"]);
  assert.equal(QUALITY.high.radius, 8);
  assert.equal(QUALITY.low.shadow, false);
  assert.ok(shadowInterval(40) > shadowInterval(16));
  const fast = new QualityMonitor();
  for (let i = 0; i < 300; i++)
    assert.equal(fast.sample(16, i * 16, "high"), null);
});

import { migrateSave, SAVE_VERSION } from "../src/save/migrations.js";
import { changedChunks } from "../src/save/chunks.js";
import { SaveStore } from "../src/save/store.js";
test("every shipped schema migrates without moving old terrain or editing the source object", () => {
  for (let version = 1; version <= 4; version++) {
    const raw = { format: "sunnyfield", version, edits: [[1, 20, 1, 11]] };
    const out = migrateSave(raw);
    assert.equal(out.version, SAVE_VERSION);
    assert.equal(out.generation.version, 1);
    assert.deepEqual(out.edits, raw.edits);
    assert.equal(raw.version, version);
  }
  assert.throws(() =>
    migrateSave({ format: "sunnyfield", version: SAVE_VERSION + 1 }),
  );
});
test("chunk persistence writes zero unchanged chunks and only one edited chunk", () => {
  const edits = [
      [1, 20, 1, 11],
      [18, 20, 1, 12],
      [-1, 20, -1, 3],
    ],
    a = changedChunks(edits);
  assert.equal(a.changes.length, 3);
  assert.equal(changedChunks(edits, a.signatures).changes.length, 0);
  const next = edits.map((e) => e.slice());
  next[1][3] = 18;
  const d = changedChunks(next, a.signatures);
  assert.deepEqual(
    d.changes.map((c) => c.key),
    ["1,0"],
  );
});
test("localStorage fallback keeps the last committed chunk set when metadata commit fails", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage"),
    data = new Map();
  let fail = false;
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      get length() {
        return data.size;
      },
      key: (i) => [...data.keys()][i],
      getItem: (k) => data.get(k) || null,
      removeItem: (k) => data.delete(k),
      setItem(k, v) {
        if (fail && k.startsWith("sunnyfield-save:"))
          throw Error("模拟磁盘已满");
        data.set(k, v);
      },
    },
  });
  try {
    const s = new SaveStore();
    s.backend = "localStorage";
    const a = {
      id: "test",
      updated: 1,
      edits: [
        [1, 20, 1, 11],
        [18, 20, 1, 12],
      ],
    };
    await s.put(a);
    fail = true;
    await assert.rejects(() =>
      s.put({
        ...a,
        updated: 2,
        edits: [
          [1, 20, 1, 18],
          [18, 20, 1, 12],
        ],
      }),
    );
    fail = false;
    assert.deepEqual((await s.all())[0].edits, a.edits);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

import { baseColumn, findBiome } from "../src/world/biomes.js";
import { PAD, pindex } from "../src/world/terrain.js";
import { HEIGHT, BLOCKS } from "../src/data/index.js";
import { villageAt, undergroundNear } from "../src/world/structures.js";
test("all four surface climates are reachable and mountains exceed the old height limit", () => {
  for (const id of ["meadow", "desert", "jungle", "mountain"]) {
    const p = findBiome(240812, id);
    assert.ok(p, id);
    assert.deepEqual(p, findBiome(240812, id));
    assert.equal(p.biome, id);
    assert.ok(p.height < HEIGHT - 8);
    if (id === "mountain") assert.ok(p.height > 70);
  }
  const a = baseColumn(150, 100, 240812),
    b = baseColumn(151, 100, 240812);
  assert.ok(Math.abs(a.continuousHeight - b.continuousHeight) < 3);
  assert.ok(Math.abs(a.tint[0] - b.tint[0]) < 0.03);
});
test("new climate terrain, tall trees and structures share exact chunk borders", () => {
  for (const [cx, cz] of [
    [3, 3],
    [4, 3],
    [6, 3],
    [17, 4],
    [-27, 13],
    [0, -15],
    [-4, -4],
  ]) {
    const a = generateChunk(cx, cz, 240812, [], "classic", 2),
      b = generateChunk(cx + 1, cz, 240812, [], "classic", 2);
    for (let y = 0; y < HEIGHT; y++)
      for (let z = 0; z < PAD; z++) {
        assert.equal(
          a[pindex(17, y, z)],
          b[pindex(1, y, z)],
          `east ${cx},${cz}/${y},${z}`,
        );
        assert.equal(
          a[pindex(16, y, z)],
          b[pindex(0, y, z)],
          `west ${cx},${cz}/${y},${z}`,
        );
      }
  }
});
test("village has 3–6 complete houses, and underground sites include stocked chests", () => {
  const v = villageAt(0, 0, 240812, "classic");
  assert.ok(v.houses.length >= 3 && v.houses.length <= 6);
  const a = generateChunk(3, 3, 240812, [], "classic", 2);
  assert.ok(a.features.some((f) => f.type === "village"));
  assert.ok(Object.values(a.entities).every((e) => e.slots.length === 27));
  assert.ok(
    Object.values(a.entities).some((e) => e.slots.some((s) => s?.id === 200)),
  );
  const seen = new Set();
  for (let z = -8; z < 8; z += 3)
    for (let x = -8; x < 8; x += 3)
      for (const f of undergroundNear(x, z, 240812)) seen.add(f.type);
  assert.ok(seen.has("mine") && seen.has("treasure"));
});
test("new decoration ids preserve legacy tiles and non-harmful cactus collisions", () => {
  assert.equal(HEIGHT, 128);
  assert.equal(BLOCKS[45].tile, 64);
  assert.equal(BLOCKS[50].solid, false);
  assert.equal(BLOCKS[46].damage, undefined);
});

import { Player } from "../src/game/player.js";
test("an unloaded column never pushes a player upward while terrain arrives", () => {
  let ready = false;
  const world = {
    loaded: () => ready,
    get: (x, y, z) => (ready ? (y < 10 ? 3 : 0) : 8),
  };
  const player = new Player(world);
  player.reset({ x: 40.5, y: 11, z: 40.5 });
  for (let i = 0; i < 60; i++) player.step(1 / 60, { forward: 1 });
  assert.deepEqual(player.p, { x: 40.5, y: 11, z: 40.5 });
  ready = true;
  for (let i = 0; i < 60; i++) player.step(1 / 60, {});
  assert.equal(player.p.y, 10);
});

test("a canonical non-keyboard adapter can move, look, place and open inventory", () => {
  const calls = [];
  const router = new InputRouter(
    {
      sample: () => ({
        move: { x: 0.25, z: 1 },
        look: { x: 2, y: -3 },
        dig: { held: true, pressed: true },
        sprint: true,
        jump: true,
        place: true,
      }),
    },
    (action, value) => calls.push([action, value]),
  );
  const i = router.sample();
  assert.equal(i.forward, 1);
  assert.equal(i.lookY, -3);
  assert.equal(i.primary, true);
  assert.equal(i.run, true);
  router.dispatch("inventory");
  router.dispatch("select", 4);
  assert.deepEqual(
    calls.map((c) => c[0]),
    ["place", "inventory", "select"],
  );
});

import { freshJourney, advanceJourney } from "../src/game/tasks.js";
test("new forest logs count toward the existing wood quest", () => {
  const p = freshJourney();
  advanceJourney(p, "dig", 55, 2);
  advanceJourney(p, "dig", 56, 2);
  assert.equal(p.wood.count, 4);
});

import { supportY } from "../src/game/creatures.js";
test("creature support collision works above the old 64-block height limit", () => {
  const w = { loaded: () => true, get: (x, y, z) => (y === 90 ? 3 : 0) };
  assert.equal(supportY(w, 2.5, 3.5, 91), 91);
});

import { formatCopy, useCopyInput } from "../src/ui/text.js";
test("action hints follow adapter labels instead of assuming keyboard keys", () => {
  const router = new InputRouter({
    labels: { jump: "向上按钮", inventory: "行囊按钮" },
    sample: () => ({}),
  });
  useCopyInput(router);
  assert.equal(
    formatCopy("按{{key:jump}}跳跃，{{key:inventory}}选材料"),
    "按向上按钮跳跃，行囊按钮选材料",
  );
  useCopyInput(new InputRouter({ labels: { jump: "空格", inventory: "E" } }));
});

test("quality reacts within three seconds even at 10 fps, without reacting to a single stall", () => {
  const monitor = new QualityMonitor();
  for (let i = 0; i < 29; i++)
    assert.equal(monitor.sample(100, i * 100, "high"), null);
  assert.equal(monitor.sample(100, 2900, "high"), "medium");
  const occasional = new QualityMonitor();
  for (let i = 0; i < 190; i++)
    assert.equal(occasional.sample(i === 20 ? 320 : 16, i * 16, "high"), null);
});

test("a border change during neighbor generation only patches the halo, even after multiple edits", () => {
  const w = Object.create(World.prototype),
    padded = generateChunk(0, 0, 42),
    posts = [];
  const near = {
    cx: 0,
    cz: 0,
    rev: 0,
    data: interior(padded),
    padded,
    dirtyAt: 0,
  };
  const far = { cx: 1, cz: 0, rev: 0, data: null, dirtyAt: 0 };
  const slot = { busy: false, worker: { postMessage: (m) => posts.push(m) } };
  Object.assign(w, {
    chunks: new Map([
      ["0,0", near],
      ["1,0", far],
    ]),
    edits: new Map(),
    byChunk: new Map(),
    workers: [slot],
    epoch: 1,
    seed: 42,
    metrics: { generated: 0, remeshed: 0, invalidated: 0 },
    queue: new Set(["1,0"]),
    jobTimes: [],
    onChunk: () => {},
    changed: 0,
  });
  w.pump();
  w.set(15, 35, 7, 11);
  w.set(15, 35, 7, 18);
  const next = generateChunk(1, 0, 42);
  const [offset] = far.pendingHalo.keys();
  w.receive(slot, {
    key: "1,0",
    epoch: 1,
    rev: 0,
    data: interior(next),
    padded: next,
    ms: 1,
  });
  assert.equal(far.padded[offset], 18);
  assert.equal(posts[1].kind, "remesh");
  assert.equal(w.metrics.generated, 1);
  assert.equal(w.metrics.remeshed, 1);
});

test("v5 exploration fields survive migration without changing the terrain", () => {
  const s = {
    format: "sunnyfield",
    version: 5,
    generation: { version: 1 },
    exploration: {
      biomes: ["meadow", "test_region"],
      structures: ["village:1,2"],
    },
  };
  const a = migrateSave(s);
  assert.equal(a.generation.version, 1);
  assert.equal(a.exploration.version, 1);
  assert.deepEqual(a.exploration.bosses, { defeated: [], fragments: [] });
  a.exploration.bosses.defeated.push("test_guardian");
  assert.deepEqual(migrateSave(a).exploration, a.exploration);
  assert.throws(() => migrateSave({ ...s, exploration: { version: 100 } }));
});
test("first conversion of inline localStorage saves writes all existing buildings", async () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const data = new Map([
    [
      "sunnyfield-save:old",
      JSON.stringify({
        id: "old",
        edits: [
          [2, 21, 3, 11],
          [-4, 21, 4, 18],
        ],
      }),
    ],
  ]);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      get length() {
        return data.size;
      },
      key: (i) => [...data.keys()][i],
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    },
  });
  try {
    const db = new SaveStore();
    db.backend = "localStorage";
    const [save] = await db.all();
    await db.put(save);
    assert.equal(db.lastWrite.chunksWritten, 2);
    assert.deepEqual((await db.all())[0].edits, save.edits);
    await db.put(save);
    assert.equal(db.lastWrite.chunksWritten, 0);
  } finally {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else delete globalThis.localStorage;
  }
});
