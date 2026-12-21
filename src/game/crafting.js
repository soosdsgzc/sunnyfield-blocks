import { cropFor } from "../data/garden.js";
import { nextGrowth } from "./garden.js";
import { TEXT } from "../ui/text.js";
import { adventure } from "./adventure.js";
import { normalizeMap } from "../data/maps.js";
import {
  BLOCKS,
  ITEMS,
  HEIGHT,
  CHUNK,
  SEA,
  bid,
  rot,
  isOpen,
  boxes,
  DIRECTIONS,
  inventory,
  stack,
  addItems,
  removeItems,
  hash,
  craft,
  FUELS,
  SMELT,
} from "../data/index.js";
import { Player, raycast, overlap, rayBox } from "./physics.js";
import { groundHeight, treeBlocks } from "../world/terrain.js";
import {
  QUESTS,
  PRIZES,
  prizeFor,
  freshJourney,
  questStatus,
  advanceJourney,
  freshVitals,
  stepVitals,
  normalizeAppearance,
} from "./tasks.js";
import { viewHit, viewAnimalHit } from "../render/camera-rig.js";

export const craftingMethods = {
  craftRecipe(recipe, bench) {
    if (this.mode === "creative") {
      this.give(recipe.out, recipe.count);
      this.audio.sound("craft");
      return true;
    }
    if (craft(this.slots, recipe, bench)) {
      this.stats.crafted++;
      this.record("craft", recipe.out, recipe.count);
      this.guide = Math.max(this.guide, 3);
      this.audio.sound("craft");
      this.changed();
      return true;
    }
    this.tell(TEXT.GAME_015);
    return false;
  },
  simulateBlocks() {
    let count = 0;
    for (const k of this.physicsQueue) {
      if (count++ >= 24) break;
      this.physicsQueue.delete(k);
      const [x, y, z] = k.split(",").map(Number),
        id = bid(this.world.get(x, y, z));
      if (BLOCKS[id]?.fall && y > 1) {
        const below = bid(this.world.get(x, y - 1, z));
        if (
          (below === 0 || below === 35) &&
          !overlap(this.player.p, x, y - 1, z)
        ) {
          this.modify(x, y, z, below === 35 ? 35 : 0);
          this.modify(x, y - 1, z, id);
        }
      }
    }
    count = 0;
    const batch = [...this.fluidQueue].slice(0, 28);
    for (const k of batch) {
      this.fluidQueue.delete(k);
      const [x, y, z] = k.split(",").map(Number);
      if (y <= 0 || y >= HEIGHT || !this.world.loaded(x, z)) continue;
      const code = this.world.get(x, y, z),
        id = bid(code);
      if (id !== 0 && id !== 35) continue;
      if (id === 35 && code >> 8 === 0) continue;
      const above = this.world.get(x, y + 1, z),
        neighbours = [
          [x - 1, z],
          [x + 1, z],
          [x, z - 1],
          [x, z + 1],
        ].map(([a, b]) => this.world.get(a, y, b));
      let level = bid(above) === 35 ? 1 : 9;
      for (const n of neighbours)
        if (bid(n) === 35) level = Math.min(level, (n >> 8) + 1);
      const below = BLOCKS[bid(this.world.get(x, y - 1, z))];
      if (level > 4 || (!below?.solid && bid(above) !== 35)) level = 9;
      const next = level <= 4 ? 35 | (level << 8) : 0;
      if (next !== code) this.modify(x, y, z, next);
    }
    for (const [key, e] of Object.entries(this.entities)) {
      if (e.type !== "growth") continue;
      if (this.rain > 0.05 && cropFor(e.id)) {
        const dt = Math.min(
          1,
          Math.max(0, this.elapsed - (e.lastRain ?? this.elapsed)),
        );
        e.due -= dt * 0.25 * this.rain;
        e.lastRain = this.elapsed;
      }
      if (e.due > this.elapsed) continue;
      const [x, y, z] = key.split(",").map(Number);
      if (!this.world.loaded(x, z)) continue;
      if (bid(this.world.get(x, y, z)) !== e.id) {
        delete this.entities[key];
        continue;
      }
      const crop = cropFor(e.id);
      if (crop) {
        if (bid(this.world.get(x, y - 1, z)) !== 40) {
          this.modify(x, y, z, 0);
          delete this.entities[key];
          continue;
        }
        const next = e.id + 1;
        this.modify(x, y, z, next);
        if (next === crop.first + 2) delete this.entities[key];
        else {
          e.id = next;
          e.due = nextGrowth(this, x, y, z, crop);
        }
      } else if (e.id === 41) {
        this.modify(x, y, z, 42, true);
        delete this.entities[key];
      } else {
        const trunk = e.id === 38 ? 9 : 10;
        const positions = treeBlocks(x, z, this.seed, trunk, this.mapType),
          base = groundHeight(x, z, this.seed, this.mapType) + 1,
          dy = y - base;
        const shifted = positions.map(([a, b, c, id]) => [a, b + dy, c, id]);
        if (
          shifted.some(
            ([a, b, c, id]) =>
              b >= HEIGHT ||
              !this.world.loaded(a, c) ||
              boxes(id).some((box) => overlap(this.player.p, a, b, c, box)),
          )
        ) {
          e.due += 15;
          continue;
        }
        this.modify(x, y, z, 0);
        for (const [a, b, c, id] of shifted) {
          const old = bid(this.world.get(a, b, c));
          if (old === 0 || BLOCKS[old]?.shape === "plant")
            this.modify(a, b, c, id);
        }
        delete this.entities[key];
      }
    }
    for (let i = 0; i < 4 && this.leafQueue.length; i++) {
      const q = this.leafQueue[0];
      if (q.at > this.elapsed) break;
      this.leafQueue.shift();
      const id = bid(this.world.get(q.x, q.y, q.z));
      if (![13, 14, 53, 54].includes(id)) continue;
      let log = false;
      for (let dx = -4; dx <= 4 && !log; dx++)
        for (let dz = -4; dz <= 4 && !log; dz++)
          for (let dy = -4; dy <= 2; dy++)
            if (
              [9, 10, 55, 56].includes(
                bid(this.world.get(q.x + dx, q.y + dy, q.z + dz)),
              )
            ) {
              log = true;
              break;
            }
      if (!log) this.modify(q.x, q.y, q.z, 0);
    }
  },
};
