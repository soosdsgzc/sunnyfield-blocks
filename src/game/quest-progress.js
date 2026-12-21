import { activity } from "./campaign.js";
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

export const questprogressMethods = {
  explore() {
    const p = this.player.p;
    if (!this.world.loaded(p.x, p.z) || !this.world.describe) return;
    this.biome = this.world.describe(p.x, p.y, p.z);
    if (this.generation?.version < 2 || this.mode === "creative") return;
    const e = this.exploration;
    if (!e.biomes.includes(this.biome.id)) {
      e.biomes.push(this.biome.id);
      this.record("biome");
      this.tell("发现了 " + this.biome.name);
    }
    for (const f of this.world.features.values()) {
      if (f.type === "cave" || e.structures.includes(f.id)) continue;
      if (
        Math.hypot(p.x - f.x, p.z - f.z) > f.radius ||
        Math.abs(p.y - (f.y + 1)) > (f.type === "village" ? 9 : 4)
      )
        continue;
      e.structures.push(f.id);
      this.record(f.type === "village" ? "village" : "ruin");
      this.tell("发现了 " + f.name);
    }
  },
  record(event, id = 0, n = 1) {
    if (this.mode === "creative") return;
    activity(this, event, id);
    const ready = advanceJourney(this.journey, event, id, n);
    for (const q of ready) {
      this.audio.sound("quest");
      this.emit("questReady", q);
    }
    this.emit("journey");
    this.changed();
  },
  claimQuest(id) {
    const i = QUESTS.findIndex((q) => q.id === id);
    if (i < 0 || questStatus(this.journey, i) !== "complete") return false;
    this.journey[id].claimed = true;
    this.journey[id].prize = prizeFor(this.seed, id);
    for (const [item, n] of [
      ...QUESTS[i].rewards,
      PRIZES[this.journey[id].prize],
    ])
      this.give(item, n);
    this.audio.sound("lever");
    this.emit("questClaimed", QUESTS[i]);
    this.emit("journey");
    this.changed();
    return true;
  },
};
