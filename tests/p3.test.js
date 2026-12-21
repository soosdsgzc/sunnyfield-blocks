import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game/game.js";
import { stack } from "../src/data/index.js";
import {
  on,
  craftJourney,
  power,
  level,
  gain,
  campaignSave,
  leaveFight,
  homeAura,
  restPoint,
  trials,
  loadCampaign,
} from "../src/game/campaign.js";
import {
  arena,
  beginTrial,
  hitTrial,
  tickChallenges,
  strength,
} from "../src/game/challenges.js";
import { populateCreatures, CREATURES } from "../src/game/creatures.js";
import { borders } from "../src/game/borders.js";
import { atlasFor } from "../src/world/landmarks.js";
import { validateSave } from "../src/save/storage.js";
const game = (difficulty = "normal") => {
  const world = {
    get: (x, y, z) => (y <= 74 ? 1 : 0),
    loaded: () => true,
    reset() {},
    stream() {},
    edits: new Map(),
    chunks: new Map(),
    sites: atlasFor(240812, "classic"),
  };
  const g = new Game(
    world,
    { burst() {}, action() {} },
    { sound() {} },
    () => {},
  );
  g.load({
    seed: 240812,
    mode: "survival",
    generation: { version: 4 },
    campaign: { difficulty },
  });
  g.slots[4] = stack(11, 2);
  craftJourney(g, "kit");
  g.player.p = { ...arena(g, 0).stone };
  g.player.grounded = true;
  return g;
};
test("P3 • peaceful and creative suspend all encounters without deleting gear", () => {
  const g = game();
  beginTrial(g, 0);
  g.setMode("peaceful");
  assert(!g.fight);
  assert(!on(g));
  g.time = 0.02;
  populateCreatures(g, 1);
  assert.equal(g.mobs.length, 0);
  g.setMode("creative");
  assert(!on(g));
  g.setMode("survival");
  assert(on(g));
  assert.equal(g.equipment.body.id, 310);
});
test("P3 • six full bars, level cap, gated recipes, sigils, two stages and hard replay", () => {
  const g = game(),
    c = g.campaign;
  assert.equal(power(g), 30);
  craftJourney(g, "kit");
  assert.equal(c.rank, 1);
  assert.equal(strength(g, 4).max, 948);
  for (const { i } of trials) {
    if (i > 0 && i < 5) {
      g.give(114 + i);
      craftJourney(g, "kit");
      assert.equal(c.rank, i + 1);
    }
    const a = arena(g, i);
    g.player.p = { ...a.stone };
    if (i === 4) {
      beginTrial(g, 4);
      assert(!g.fight);
      craftJourney(g, "key");
      assert.equal(strength(g, 4).max, 504);
    }
    beginTrial(g, i);
    const f = g.fight;
    assert.equal(f.hp, f.max);
    hitTrial(g, { point: f });
    assert.equal(f.hp, f.max);
    let hits = 0,
      fly = false;
    while (g.fight && hits++ < 120) {
      g.vitals.invulnerable = 10;
      tickChallenges(g, 0.1);
      if (f.air) {
        fly = true;
        g.selected = g.slots.findIndex((s) => s?.id === 316);
        hitTrial(g, { point: { x: f.x, y: f.y + 3.15, z: f.z } });
        g.selected = g.slots.findIndex((s) => s?.id === 304);
        assert(!f.air);
      }
      if (f.state === "stun") {
        g.player.p = {
          x: f.x + Math.sin(f.yaw) * 2,
          y: f.baseY,
          z: f.z + Math.cos(f.yaw) * 2,
        };
        for (let j = 0; j < 5 && g.fight && !f.air; j++) {
          g.attackCooldown = 0;
          hitTrial(g, { point: f });
        }
      }
      g.attackCooldown = 0;
    }
    assert(c.wins[i]);
    if (i === 4) assert(fly);
  }
  g.give(119);
  craftJourney(g, "kit");
  gain(g, 9999);
  assert.equal(level(g), 30);
  assert.equal(power(g), 1000);
  assert.equal(g.equipment.cape.id, 318);
  assert(c.ending);
  assert(c.pet);
  g.player.p = { ...arena(g, 5).stone };
  beginTrial(g, 5, true);
  assert(g.fight.hard);
  assert.equal(g.fight.max, 945);
  const s = validateSave(JSON.parse(JSON.stringify(g.snapshot())));
  g.load(s);
  assert.equal(power(g), 1000);
  assert.equal(g.campaign.wins.filter(Boolean).length, 6);
  assert.equal(g.exploration.bosses.fragments.length, 4);
});
test("P3 • failure clock, gear, coins, tip counter, nearest fire and potion", () => {
  for (const d of ["normal", "gentle"]) {
    const g = game(d),
      c = g.campaign;
    c.coins = 100;
    const before = structuredClone(g.slots);
    for (let j = 0; j < 5; j++) {
      beginTrial(g, 0);
      if (j) assert.equal(g.fight.hp, 44);
      g.fight.hp = 44;
      g.restNeeded("test");
      assert.deepEqual(g.slots, before);
      assert.equal(c.losses[0], j + 1);
      assert.equal(c.stones, j + 1);
      if (!j) assert.equal(c.coins, d === "normal" ? 90 : 100);
      assert(
        Math.abs(
          c.memory[0].until - Date.now() - (d === "normal" ? 300000 : 1800000),
        ) < 1000,
      );
      assert.deepEqual(restPoint(g), arena(g, 0).stone);
      g.restAtHome();
      g.player.grounded = true;
    }
    craftJourney(g, "potion");
    assert.equal(c.ward, 60);
    assert.equal(c.stones, 0);
    c.memory[0].until = Date.now() - 1;
    beginTrial(g, 0);
    assert.equal(g.fight.hp, g.fight.max);
  }
});
test("P3 • half damage, longer warning and a safe sidestep", () => {
  const results = [];
  for (const d of ["normal", "gentle"]) {
    const g = game(d);
    beginTrial(g, 0);
    tickChallenges(g, 1.4);
    const f = g.fight;
    assert.equal(f.state, "warn");
    const warn = f.duration;
    g.player.p.x += 5;
    tickChallenges(g, warn);
    assert.equal(g.vitals.health, 20);
    g.receiveCreatureHit(6, f);
    results.push([warn, 20 - g.vitals.health]);
  }
  assert(results[1][0] > results[0][0]);
  assert(Math.abs(results[0][1] - 2 * results[1][1]) < 0.001);
});
test("P3 • torch exclusion, capped visitors and lit homes", () => {
  const g = game();
  g.time = 0.01;
  g.player.p = { x: 121, y: 75, z: 48 };
  g.world.chunks.set("7,3", {
    cx: 7,
    cz: 3,
    lights: Array.from({ length: 81 }, (_, i) => [
      96 + 6 * (i % 9),
      75,
      24 + 6 * Math.floor(i / 9),
      34,
    ]),
  });
  const hostiles = () => g.mobs.filter((m) => !CREATURES[m.kind].friendly);
  for (let j = 0; j < 50; j++) populateCreatures(g, 2);
  assert.equal(hostiles().length, 0);
  g.world.chunks.clear();
  for (let j = 0; j < 50; j++) populateCreatures(g, 2);
  assert(hostiles().length > 0 && hostiles().length <= 6);
  g.campaign.wins[4] = true;
  g.entities["121,75,49"] = { type: "growth", due: 100 };
  craftJourney(g, "beacon");
  assert(homeAura(g, g.player.p));
  assert.equal(g.entities["121,75,49"].due, 20);
  populateCreatures(g, 2);
  assert.equal(hostiles().length, 0);
});
test("P3 • all borders yield to seals, return is free", () => {
  const g = game();
  for (const [i, r] of [
    [0, 300],
    [1, 600],
    [2, 900],
    [4, 3],
  ]) {
    let found = false;
    for (let j = -120; j <= 120; j++) {
      g.player.p = { x: r + j, y: i === 4 ? 10 : 75, z: 8 };
      borders(g, 0.1);
      if (g.barrier?.id === i) {
        found = true;
        break;
      }
    }
    assert(found);
    g.player.p.x -= 0.5;
    g.player.p.y += 0.1;
    borders(g, 0.1);
    assert(!g.barrier);
    g.campaign.wins[i] = true;
    g.player.p.x += 0.5;
    borders(g, 0.1);
    assert(!g.barrier);
  }
});
test("P3 • corrupt campaign data is bounded, gear upgrade is atomic", () => {
  const g = game();
  g.slots = g.slots.map(() => stack(11, 64));
  g.campaign.wins[0] = true;
  g.slots[0] = stack(115, 2);
  craftJourney(g, "kit");
  assert.equal(g.slots[0].n, 2);
  assert.equal(g.campaign.rank, 1);
  loadCampaign(g, {
    xp: Infinity,
    rank: -3,
    camps: [null, {}],
    key: true,
    wins: [],
    memory: [{ hp: 1, until: 1 }],
  });
  assert(!g.campaign.key);
  assert.equal(g.campaign.xp, 0);
  assert(!on(g));
  assert.deepEqual(g.campaign.camps, []);
});
