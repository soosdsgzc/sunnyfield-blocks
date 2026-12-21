import { uncover, unlock } from "./album.js";
import { beginStep, rememberStep, furnitureUse } from "./construction.js";
import { track, machineUse } from "./machines.js";
import { doors, doorAt, toggleDoor } from "./doorway.js";
import { young, fodder, feedPair } from "./ranch.js";
import { seedFor, cropFor } from "../data/garden.js";
import { nextGrowth } from "./garden.js";
import { homeAura } from "./campaign.js";
import { useRelic } from "./relics.js";
import { byKind, byRegion } from "../data/expedition.js";
import { befriend } from "./companions.js";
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
import { Player, raycast, overlap, rayBox, occupied } from "./physics.js";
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

export const interactionMethods = {
  current() {
    return this.slots[this.selected];
  },
  select(n) {
    this.chain = null;
    this.selected = (n + 9) % 9;
    this.mine = null;
    this.uiDirty = true;
    this.emit("selected", ITEMS[this.current()?.id]?.name || TEXT.UI_034);
  },
  give(id, n = 1, pos = null, dur = ITEMS[id]?.durability || 0) {
    const remaining = addItems(this.slots, id, n, dur);
    if (n > remaining)
      this.emit("pickup", { name: ITEMS[id].name, count: n - remaining });
    if (remaining) {
      const p = pos || this.player.p;
      this.drops.push({
        id,
        dur,
        n: remaining,
        x: p.x + 0.5,
        y: p.y + 0.5,
        z: p.z + 0.5,
        age: 0,
      });
      if (this.drops.length > 128) this.drops.shift();
      this.tell(TEXT.GAME_001);
    }
    this.changed();
  },
  consume() {
    if (this.mode === "creative") return;
    const s = this.current();
    if (s && --s.n <= 0) this.slots[this.selected] = null;
    this.changed();
  },
  wear() {
    if (this.mode === "creative") return;
    const s = this.current();
    if (s && ITEMS[s.id]?.durability) {
      s.dur--;
      if (s.dur <= 0) {
        this.slots[this.selected] = null;
        this.audio.sound("break");
        this.tell(TEXT.GAME_002);
      }
      this.changed();
    }
  },
  modify(x, y, z, code, growing = false) {
    const ok = this.world.set(x, y, z, code);
    if (ok) {
      track(this, x, y, z, code);
      if (!growing && this.town?.plots) {
        delete this.town.plots[x + "," + y + "," + z];
        delete this.town.plots[x + "," + (y + 1) + "," + z];
      }
      for (const [a, b, c] of [
        [x, y, z],
        [x, y + 1, z],
        [x - 1, y, z],
        [x + 1, y, z],
        [x, y, z - 1],
        [x, y, z + 1],
        [x, y - 1, z],
      ]) {
        this.physicsQueue.add(`${a},${b},${c}`);
        this.fluidQueue.add(`${a},${b},${c}`);
      }
      this.changed();
    }
    return ok;
  },
  hit() {
    return viewHit(
      this.world,
      this.player,
      this.view,
      [112, 114].includes(this.current()?.id),
    );
  },
  mineTime(hit) {
    const b = BLOCKS[hit.id],
      held = ITEMS[this.current()?.id],
      tool = held?.durability ? held : null;
    if (hit.id >= 154 && hit.id <= 156) return Infinity;
    if (hit.id === 8 && hit.y === 0) return Infinity;
    if (b.use === "relic") return Infinity;
    if (cropFor(hit.id)) return 0.1;
    if (this.mode === "creative") return 0.15;
    if (!Number.isFinite(b.hardness)) return Infinity;
    if (b.level && !(tool?.tool === b.tool && tool.tier >= b.level))
      return Infinity;
    return Math.max(
      0.12,
      b.hardness /
        (tool?.tool && tool.tool === b.tool ? 1.8 + (tool.tier || 1) * 1.1 : 1),
    );
  },
  dig(hit) {
    if (
      !hit ||
      hit.id === 35 ||
      (hit.id === 8 && (this.mode !== "creative" || hit.y === 0))
    )
      return false;
    if (!Number.isFinite(this.mineTime(hit))) return false;
    let { x, y, z, id, code } = hit;
    const parts = doorAt(this.world, hit);
    if (parts && !parts.length) return false;
    if (id === 43) {
      y--;
      id = 26;
      code = this.world.get(x, y, z);
    }
    if (id === 44) {
      const d = DIRECTIONS[rot(code)];
      x -= d[0];
      z -= d[1];
      id = 33;
    }
    if (this.mode !== "creative") {
      if ([13, 14, 53, 54].includes(id)) {
        const held = ITEMS[this.current()?.id],
          tool = held?.durability ? held : null;
        if (tool?.tool === "shears") this.give(id, 1, { x, y, z });
        else {
          const h = hash(x + y, z, this.seed + this.stats.dug);
          if (h > 0.72) this.give(id === 13 ? 38 : 39, 1, { x, y, z });
          if (h < 0.12) this.give(111, 1, { x, y, z });
        }
      } else if (cropFor(id)?.first === id - 2) {
        const c = cropFor(id);
        this.give(c.food, 2, { x, y, z });
        this.give(c.seed, 2, { x, y, z });
        this.tell(c.name + " × 2 · 留下了两颗种子");
      } else if (id === 42) {
        this.give(109, 2, { x, y, z });
        this.give(108, 2, { x, y, z });
      } else
        this.give(
          id === 1 ? 2 : BLOCKS[id].drop || id,
          BLOCKS[id].amount || 1,
          { x, y, z },
        );
      this.wear();
    }
    const key = `${x},${y},${z}`,
      entity =
        this.entities[key] ||
        (!this.world.edits.has(key)
          ? this.world.generatedEntities?.get(key)
          : null);
    if (entity) {
      for (const s of entity.slots || [
        entity.input,
        entity.fuel,
        entity.output,
      ])
        if (s) this.give(s.id, s.n, { x, y, z }, s.dur);
      delete this.entities[key];
    }
    if (id === 40 && cropFor(bid(this.world.get(x, y + 1, z)))) {
      const plant = this.world.get(x, y + 1, z);
      this.dig({ x, y: y + 1, z, id: bid(plant), code: plant });
    }
    this.modify(x, y, z, 0);
    if (parts)
      for (const [a, b, c] of parts)
        if (a !== x || b !== y || c !== z) this.modify(a, b, c, 0);
    if (id === 26) this.modify(x, y + 1, z, 0);
    if (id === 33) {
      const [dx, dz] = DIRECTIONS[rot(code)];
      this.modify(x + dx, y, z + dz, 0);
    }
    if ([9, 10, 55, 56].includes(id)) {
      for (let a = -4; a <= 4; a++)
        for (let b = -2; b <= 6; b++)
          for (let c = -4; c <= 4; c++) {
            const q = bid(this.world.get(x + a, y + b, z + c));
            if ([13, 14, 53, 54].includes(q))
              this.leafQueue.push({
                x: x + a,
                y: y + b,
                z: z + c,
                at: this.elapsed + 5 + hash(a, c) * 6,
              });
          }
    }
    this.visuals.burst(x, y, z, BLOCKS[id].color);
    this.audio.sound("dig", id);
    this.stats.dug++;
    this.record("dig", id);
    uncover(this, x, y, z, id);
    this.guide = Math.max(this.guide, 1);
    this.mine = null;
    this.changed();
    return true;
  },
  pickBlock() {
    if (this.mode !== "creative") return;
    const h = this.hit();
    if (!h) return;
    const id =
      { 43: 26, 44: 33, 142: 141, 143: 141, 144: 141, 161: 139 }[h.id] || h.id;
    if (!ITEMS[id] || ITEMS[id].hidden || id === 35)
      return this.tell(TEXT.PICK_OTHER);
    let slot = this.slots.findIndex((s) => s?.id === id);
    if (slot < 0 || slot >= 9) {
      const free = this.slots.findIndex((s) => !s);
      if (slot < 0 && free < 0) return this.tell(TEXT.PICK_FULL);
      const to = free >= 0 && free < 9 ? free : this.selected;
      const from = slot < 0 ? free : slot;
      const sample =
        slot < 0 ? stack(id, ITEMS[id].stack || 64) : this.slots[from];
      this.slots[from] = this.slots[to];
      this.slots[to] = sample;
      slot = to;
      this.changed();
    }
    this.select(slot);
    this.audio.sound("ui");
  },
  repeatBuild(dt, intent) {
    const chain = this.chain;
    if (!chain) return;
    if (
      !intent.placeHeld ||
      intent.primary ||
      this.selected !== chain.slot ||
      this.current()?.id !== chain.id
    ) {
      this.chain = null;
      return;
    }
    if ((chain.left -= dt) > 0) return;
    chain.left = 0.17;
    const h = this.hit();
    if (!h || BLOCKS[h.id]?.use || this.animalHit() || this.inspect(null, 4))
      return;
    this.placeAgainst(h, this.current());
  },
  use() {
    this.chain = null;
    if (this.useAdventure()) return;
    const h = this.hit(),
      ah = this.animalHit(),
      s = this.current(),
      it = ITEMS[s?.id];
    if (h && h.id >= 154 && h.id <= 156) {
      this.emit("story");
      return;
    }
    if (ah && (!h || ah.distance < h.distance)) {
      const a = ah.animal;
      if (byKind[a.kind]) return befriend(this, a);
      const ranch = this.generation?.version >= 4;
      if (
        ranch &&
        a.eggAt > 0 &&
        a.eggAt <= this.elapsed &&
        a.kind === "duck"
      ) {
        a.eggAt = 0;
        this.give(327);
        this.audio.sound("reward");
        this.tell("收到暖窝蛋！和番茄一起做蛋饼吧。");
        this.emit("checkpoint");
        return;
      }
      if (s?.id === 113 && a.kind === "sheep" && !a.shorn && !young(a)) {
        a.shorn = true;
        a.regrow = this.elapsed + 150;
        this.give(22, 3);
        this.wear();
        this.audio.sound("craft");
        this.tell(TEXT.GAME_003);
      } else if (fodder(s?.id)) {
        this.consume();
        this.stats.fed++;
        this.record("feed");
        a.regrow = Math.min(a.regrow || Infinity, this.elapsed + 30);
        a.nextTurn = this.elapsed + 5;
        this.visuals.burst(a.x - 0.5, a.y + 0.7, a.z - 0.5, "#f2b849", 8);
        this.audio.sound("feed");
        this.tell(
          ranch
            ? feedPair(this, a)
            : a.kind === "sheep"
              ? TEXT.GAME_004
              : TEXT.GAME_005,
        );
        if (ranch) this.emit("checkpoint");
      } else {
        this.audio.sound("feed");
        this.tell(a.kind === "sheep" ? TEXT.GAME_006 : TEXT.GAME_007);
      }
      return;
    }
    if (ITEMS[s?.id]?.nutrition || [110, 111].includes(s?.id)) {
      this.eat();
      return;
    }
    if (!h) {
      this.visuals.action?.(null, "use");
      this.audio.sound("swing");
      return;
    }
    if (furnitureUse(this, h)) return;
    if (machineUse(this, h)) return;
    if (toggleDoor(this, h)) return;
    if ([26, 43].includes(h.id)) {
      const y = h.id === 43 ? h.y - 1 : h.y,
        code = this.world.get(h.x, y, h.z),
        next = code ^ 1024;
      if (
        isOpen(code) &&
        boxes(next).some(
          (b) =>
            overlap(this.player.p, h.x, y, h.z, b) ||
            overlap(this.player.p, h.x, y + 1, h.z, b),
        )
      ) {
        this.tell(TEXT.GAME_008);
        return;
      }
      this.modify(h.x, y, h.z, next);
      this.modify(h.x, y + 1, h.z, (next & ~255) | 43);
      this.audio.sound("door");
      return;
    }
    if (BLOCKS[h.id]?.use && !this.sneaking) {
      const kind = BLOCKS[h.id].use,
        key = `${h.x},${h.y},${h.z}`;
      if (kind === "relic") return useRelic(this, h);
      if (kind === "bed") {
        // A roof, leaves, or an upstairs floor are not the bedside floor.
        const spot = bedside(this.world, h, this.player.p);
        if (!spot) return this.tell("床边留一格空地，就能在这里安家啦");
        this.home = spot;
        if (this.time < 0.24 || this.time > 0.76) {
          this.time = 0.29;
          unlock(this, 4);
          this.emit("sleep");
          this.tell(TEXT.GAME_009);
        } else this.tell(TEXT.GAME_010);
        if (this.campaign)
          this.campaign.beds = [
            ...this.campaign.beds.slice(-15),
            { ...this.home },
          ];
        this.record("home");
        if (this.mode === "survival") {
          this.vitals.health = 20;
          this.vitals.air = 12;
          this.vitals.hunger = Math.max(1, this.vitals.hunger - 1);
          this.emit("vitals");
        }
        this.changed();
        return;
      }
      if (kind === "chest" && !this.entities[key])
        this.entities[key] = structuredClone(
          (!this.world.edits.has(key)
            ? this.world.generatedEntities?.get(key)
            : null) || { type: "chest", slots: Array(27).fill(null) },
        );
      if (kind === "furnace" && !this.entities[key])
        this.entities[key] = {
          type: "furnace",
          input: null,
          fuel: null,
          output: null,
          burn: 0,
          progress: 0,
        };
      this.emit("open", { kind, key });
      this.audio.sound("ui");
      return;
    }
    if (it?.tool === "hoe" && (h.id === 1 || h.id === 2 || h.id === 90)) {
      if (bid(this.world.get(h.x, h.y + 1, h.z)) === 0) {
        this.modify(h.x, h.y, h.z, 40);
        this.wear();
        this.audio.sound("dig", 2);
        this.visuals.placed(h.x, h.y, h.z);
      }
      return;
    }
    if (s?.id === 114 && h.id === 35) {
      this.modify(h.x, h.y, h.z, 0);
      if (this.mode !== "creative") {
        this.slots[this.selected] = stack(112);
        this.changed();
      } else this.slots[this.selected] = stack(112);
      this.audio.sound("water");
      return;
    }
    if (!s) return;
    const block = BLOCKS[s.id];
    // Arm hold-to-build only after one ordinary block landed. Subsequent
    // placements never re-enter animal, panel, meal or machine interactions.
    if (
      this.placeAgainst(h, s) &&
      block?.solid &&
      !block.use &&
      !block.hidden &&
      ![26, 33, 141].includes(s.id) &&
      !block.shape &&
      !block.fall
    ) {
      this.chain = { id: s.id, slot: this.selected, left: 0.38 };
    }
  },
  placeAgainst(h, s) {
    const crop = seedFor(s.id);
    let id = crop ? crop.first : s.id === 108 ? 41 : s.id === 112 ? 35 : s.id;
    if (!BLOCKS[id]) return;
    const n = h.normal,
      x = h.x + n.x,
      y = h.y + n.y,
      z = h.z + n.z;
    if (y <= 0 || y >= HEIGHT - 2) {
      this.tell(TEXT.GAME_011);
      return;
    }
    const current = BLOCKS[bid(this.world.get(x, y, z))];
    if (current && current.id !== 35 && current.shape !== "plant") return;
    if (
      cropFor(current?.id) ||
      ((crop || id === 41) && current?.shape === "plant")
    ) {
      this.tell("这里已经种了东西，先收下它吧。");
      return;
    }
    if (crop || [36, 37, 38, 39, 41].includes(id)) {
      const ground = bid(this.world.get(x, y - 1, z));
      if (
        !(crop || id === 41 ? ground === 40 : [1, 2, 40, 90].includes(ground))
      ) {
        this.tell(crop || id === 41 ? TEXT.GAME_012 : TEXT.GAME_013);
        return;
      }
    }
    const rotation =
        ((Math.round(-this.player.yaw / (Math.PI / 2)) % 4) + 4) % 4,
      code = id | (rotation << 8),
      placements = [[x, y, z, code]];
    if (id === 141) placements.splice(0, 1, ...doors(x, y, z, rotation));
    if (id === 26) placements.push([x, y + 1, z, 43 | (rotation << 8)]);
    if (id === 33) {
      const [dx, dz] = DIRECTIONS[rotation];
      placements.push([x + dx, y, z + dz, 44 | (rotation << 8)]);
    }
    if (
      placements.some(
        ([a, b, c, v]) =>
          !this.world.loaded(a, c) ||
          b >= HEIGHT - 1 ||
          (id === 141 && this.world.get(a, b, c) !== 0) ||
          [...boxes(v)].some(
            (box) =>
              overlap(this.player.p, a, b, c, box) ||
              this.occupiedByAdventure(a, b, c, box),
          ) ||
          (bid(this.world.get(a, b, c)) !== 0 &&
            bid(this.world.get(a, b, c)) !== 35 &&
            BLOCKS[bid(this.world.get(a, b, c))]?.shape !== "plant"),
      )
    ) {
      this.tell(TEXT.GAME_014);
      return;
    }
    const step =
      !crop && ![35, 38, 39, 41].includes(id)
        ? beginStep(this, placements)
        : null;
    for (const [a, b, c, v] of placements)
      this.modify(a, b, c, id === 35 ? 35 : v);
    if (crop || [38, 39, 41].includes(id))
      this.entities[`${x},${y},${z}`] = {
        type: "growth",
        due: crop
          ? nextGrowth(this, x, y, z, crop)
          : this.elapsed +
            (homeAura(this, { x, y, z }) ? 20 : id === 41 ? 70 : 100),
        id,
      };
    if (s.id === 112) {
      if (this.mode !== "creative") this.slots[this.selected] = stack(114);
    } else this.consume();
    rememberStep(this, step, [{ id, n: 1 }]);
    this.stats.placed++;
    this.record("place", id);
    if (id <= 34 && ![1, 2, 3, 5, 6, 7, 8, 13, 14, 15, 16, 17].includes(id))
      this.record("build", id);
    this.guide = Math.max(this.guide, 2);
    this.visuals.placed(x, y, z);
    this.audio.sound(id === 35 ? "water" : "place", id);
    this.changed();
    return true;
  },
  strike(hit) {
    this.visuals.action?.(hit, "mine");
    this.audio.sound(hit ? "chip" : "swing", hit?.id);
    this.emit("action", { hit: !!hit });
    if (hit && BLOCKS[hit.id].use === "relic") {
      this.tell("对准图案，使用互动键");
      return;
    }
    if (hit && !Number.isFinite(this.mineTime(hit)))
      this.tell(
        BLOCKS[hit.id].region
          ? "需要" +
              ITEMS[byRegion[BLOCKS[hit.id].region].requires].name +
              "或更高等级的镐"
          : hit.id === 8
            ? TEXT.GAME_018
            : `需要${["", TEXT.GAME_019, TEXT.GAME_020, TEXT.GAME_021][BLOCKS[hit.id].level] || ""}镐或更好的工具来采集。`,
      );
  },
};

export function bedside(world, h, p) {
  const options = [];
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++) {
      const x = h.x + dx,
        z = h.z + dz;
      if (!world.loaded(x, z)) continue;
      for (const dy of [0, -1, 1]) {
        const y = h.y + dy,
          at = { x: x + 0.5, y, z: z + 0.5 };
        if (
          y < 1 ||
          y >= HEIGHT - 1 ||
          bid(world.get(x, y, z)) === 35 ||
          bid(world.get(x, y + 1, z)) === 35
        )
          continue;
        if (occupied(world, at) || !occupied(world, { ...at, y: y - 0.08 }))
          continue;
        const score =
          Math.abs(dy) * 30 +
          Math.hypot(dx, dz) * 3 +
          Math.hypot(at.x - p.x, at.z - p.z);
        options.push({ at, score });
      }
    }
  return options.sort((a, b) => a.score - b.score)[0]?.at;
}
