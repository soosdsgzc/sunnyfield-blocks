import test from "node:test";
import assert from "node:assert/strict";
import { people, deal, initTown, townGoal } from "../src/game/town.js";
import { feedPair, tend, animalBox } from "../src/game/ranch.js";
import { nextGrowth } from "../src/game/garden.js";
import { crops } from "../src/data/garden.js";
import { stack, craft, RECIPES, BLOCKS, ITEMS } from "../src/data/index.js";
const noop = () => {};
function fixture() {
  const g = {
    generation: { version: 4 },
    mapType: "classic",
    seed: 240812,
    world: { loaded: () => true, get: (_, y) => (y === 1 ? 1 : 0) },
    elapsed: 10,
    player: { p: { x: 1, y: 2, z: 1 } },
    campaign: { coins: 30 },
    slots: [stack(11, 6)],
    animals: [],
    current: noop,
    audio: { sound: noop },
    visuals: { burst: noop },
    changed: noop,
    emit: noop,
  };
  initTown(g);
  g.residents.push({ i: 0, ...g.player.p });
  return g;
}
test("full bag, creative, stale and remote dialogue cannot debit coins", () => {
  const g = fixture(),
    m = g.residents[0];
  deal(g, m, 2);
  assert.equal(g.campaign.coins, 30);
  g.slots.push(null);
  g.mode = "creative";
  deal(g, m, 2);
  g.mode = "peaceful";
  deal(g, { ...m }, 2);
  m.x = 12;
  deal(g, m, 2);
  assert.equal(g.campaign.coins, 30);
  assert.equal(g.slots[1], null);
});
test("orders cannot pay twice, world pin and counters migrate", () => {
  const g = fixture(),
    m = g.residents[0];
  deal(g, m, "accept");
  deal(g, m, "finish");
  deal(g, m, "finish");
  assert.equal(g.campaign.coins, 37);
  initTown(g, { ...g.town, pin: true, active: 99 });
  assert.equal(g.town.active, null);
  assert.equal(townGoal(g).x, 64);
  assert.deepEqual(g.town.done, [1, 0, 0]);
});
test("known seeds and orders, two growth steps, water and home beacon", () => {
  const g = fixture();
  for (const d of people) {
    for (const [id] of d.offers) assert.ok(ITEMS[id]);
    for (const [, id] of d.orders) assert.ok(ITEMS[id]);
  }
  for (const c of crops) {
    assert.equal(BLOCKS[c.first + 2].drop, c.seed);
    assert.equal(nextGrowth(g, 3, 3, 3, c), 10 + c.seconds);
  }
  g.world.get = () => 35;
  g.campaign.beacon = { x: 3, y: 3, z: 3 };
  assert.ok(nextGrowth(g, 3, 3, 3, crops[0]) < 17);
});
test("both new recipes work with a hand grid", () => {
  for (const out of [326, 328]) {
    const r = RECIPES.find((r) => r.out === out),
      bag = Object.keys(r.need).map((id) => stack(+id));
    assert.ok(craft(bag, r));
    assert.equal(bag[0].id, out);
  }
});
test("same species, visible, within 45s, no immediate second baby", () => {
  const g = fixture();
  const [a, b] = (g.animals = [
    { x: 4, y: 2, z: 4, kind: "duck", id: 1 },
    { x: 6, y: 2, z: 4, kind: "sheep", id: 2 },
  ]);
  feedPair(g, a);
  feedPair(g, b);
  assert.equal(g.animals.length, 2);
  b.kind = "duck";
  b.readyUntil = 0;
  g.elapsed += 46;
  feedPair(g, b);
  assert.equal(g.animals.length, 2);
  feedPair(g, a);
  assert.equal(g.animals.length, 3);
  feedPair(g, b);
  feedPair(g, a);
  assert.equal(g.animals.length, 3);
  const child = g.animals[2];
  assert.ok(animalBox(child)[4] < 0.6);
  g.elapsed = child.growAt;
  tend(g, child);
  assert.equal(animalBox(child)[4], 0.8);
});
import { tickTown } from "../src/game/town.js";
test("market walkers detour around a player's wall and never edit it", () => {
  const g = fixture();
  g.residents = [];
  g.world.features = new Map([
    [
      "town",
      {
        id: "town",
        x: 1,
        y: 1,
        z: 1,
        type: "village",
        houses: [
          { x: -17, z: -15 },
          { x: 1, z: -19 },
          { x: 19, z: -15 },
        ],
      },
    ],
  ]);
  const wall = (x, z) => z === 10 && x >= -4 && x <= -1;
  g.world.get = (x, y, z) =>
    y === 1 || (wall(x, z) && (y === 2 || y === 3)) ? 1 : 0;
  g.time = 0.3;
  tickTown(g, 0.05);
  g.time = 0.4;
  for (let i = 0; i < 500; i++) {
    tickTown(g, 0.05);
    const m = g.residents[0];
    assert.ok(!wall(Math.floor(m.x), Math.floor(m.z)));
  }
  assert.ok(g.residents[0].working);
});
