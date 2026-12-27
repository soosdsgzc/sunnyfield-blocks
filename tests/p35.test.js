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
import {
  guardWindow,
  inZone,
  trialDamage,
  raiseShield,
} from "../src/game/trial-rules.js";
test("P3.5 · last-frame shield, safe ground, held and rear guards", () => {
  for (const kind of ["normal", "gentle"]) {
    for (const timing of ["timed", "early", "rear", "safe", "unblocked"]) {
      const g = game(kind);
      beginTrial(g, 0);
      const f = g.fight;
      g.player.p = { x: f.x, y: f.y, z: f.z + 2.5 };
      g.player.yaw = timing === "rear" ? Math.PI : 0;
      tickChallenges(g, 1.4);
      assert(inZone(f, g.player.p));
      if (timing === "safe") g.player.p.z += 2;
      const block = !["safe", "unblocked"].includes(timing);
      raiseShield(g, { block, primary: true }, true);
      if (timing === "early") g.elapsed += guardWindow(g) + 0.01;
      tickChallenges(g, f.left);
      assert.equal(f.perfect, timing === "timed");
      assert.equal(g.vitals.health === 20, ["timed", "safe"].includes(timing));
      tickChallenges(g, 0.37);
      assert.equal(
        f.openFor,
        2.25 + (kind === "gentle" ? 0.65 : 0) + (f.perfect ? 0.55 : 0),
      );
    }
  }
});
test("P3.5 · feedback and cooldown match actual damage", () => {
  const g = game();
  beginTrial(g, 0);
  const f = g.fight;
  const hits = [];
  g.emit = (k, v) => {
    if (k === "action") hits.push(v.hit);
  };
  tickChallenges(g, 1.4);
  tickChallenges(g, f.left);
  hitTrial(g, { point: f });
  assert.equal(f.hp, f.max);
  tickChallenges(g, 0.37);
  hitTrial(g, { point: f });
  assert.deepEqual(hits, [false, true]);
  assert.equal(f.feedback.value, f.max - f.hp);
});
test("P3.5 · no damage cliff around suggested power", () => {
  for (const base of [5, 8, 12, 16, 21, 27])
    for (const gentle of [false, true]) {
      let last = 1;
      for (let j = 0; j <= 160; j++) {
        const value = trialDamage(base, j / 100, gentle);
        assert(value >= last && value - last <= 1);
        last = value;
      }
    }
});
import { pose, guardian } from "../src/render/guardian-rig.js";
test("P3.5 · bounded rig poses and recovery at sixty frames per second", () => {
  for (let i = 0; i < 6; i++) {
    const f = {
      i,
      shape: "near",
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      hitFlash: 0,
      duration: 1.48,
      openFor: 2.25,
    };
    const model = {
      sculpt: {
        part(p, shape, tier, x, y, z, w, h, d, color, rx, ry, rz) {
          assert(shape && tier && color);
          assert([rx, ry, rz].every(Number.isFinite));
          model.measure(p, x, y, z, w, h, d);
        },
      },
      n: 0,
      measure(p, x, y, z, w, h, d) {
        this.n++;
        assert([p.x, p.y, p.z, x, y, z, w, h, d].every(Number.isFinite));
        assert(w > 0 && h > 0 && d > 0);
      },
    };
    for (const [state, length] of [
      ["idle", 1.3],
      ["warn", 1.48],
      ["cast", 0.36],
      ["stun", 2.25],
    ]) {
      f.state = state;
      for (let frame = 0; frame <= Math.ceil(length * 60); frame++) {
        f.left = Math.max(0, length - frame / 60);
        model.n = 0;
        guardian(model, f, frame / 60);
        assert(model.n < 104 && model.n > 20);
      }
    }
    assert.equal(pose(f, 0).stretch, 1);
  }
});
