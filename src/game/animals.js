import { assist } from "./life.js";
import { tend, young } from "./ranch.js";
import { bodyClear } from "./creatures.js";
import { byKind } from "../data/expedition.js";
import { walkFriend, meetFriends } from "./companions.js";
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

export const animalsMethods = {
  makeAnimals() {
    return [
      [-6, 15, "sheep"],
      [4, 17, "sheep"],
      [-9, 12, "sheep"],
      [8, 15, "duck"],
      [12, 6, "duck"],
      [-5, 18, "sheep"],
    ].map(([x, z, kind], i) => {
      if (
        groundHeight(
          x,
          z,
          this.seed,
          this.mapType,
          this.generation?.version || 1,
        ) <=
        15 + (this.lift || 0)
      ) {
        x = -4 + i * 1.7;
        z = 10;
      }
      return {
        id: i,
        x: x + 0.5,
        z: z + 0.5,
        y:
          groundHeight(
            x,
            z,
            this.seed,
            this.mapType,
            this.generation?.version || 1,
          ) + 1,
        kind,
        yaw: hash(i, 2) * 6.28,
        phase: hash(i, 7) * 10,
        shorn: false,
        regrow: 0,
        nextTurn: i + 2,
        moving: false,
      };
    });
  },
  animalHit() {
    return viewAnimalHit(
      this.world,
      this.player,
      this.view,
      this.mount ? this.animals.filter((a) => a !== this.mount) : this.animals,
    );
  },
  updateAnimals(dt) {
    if (this.generation?.version >= 4) meetFriends(this);
    for (const a of this.life?.current || this.animals) {
      const ai = this.life?.act.get(a);
      a.sleeping = !!(ai?.sleep || a.restUntil > this.elapsed);
      if (a.sleeping && a !== this.mount) {
        a.moving = false;
        continue;
      }
      if (byKind[a.kind]) {
        assist(this, a);
        walkFriend(this, a, dt);
        continue;
      }
      const x = Math.floor(a.x),
        z = Math.floor(a.z);
      if (!this.world.loaded(x, z)) continue;
      if (a.regrow && this.elapsed > a.regrow) {
        a.shorn = false;
        a.regrow = 0;
      }
      if (!ai && this.elapsed > a.nextTurn) {
        a.yaw =
          hash(a.id, Math.floor(this.elapsed / 4), this.seed) * Math.PI * 2;
        a.nextTurn =
          this.elapsed + 2 + hash(a.id, Math.floor(this.elapsed), 9) * 4;
        a.moving = hash(a.id, Math.floor(this.elapsed), 3) > 0.3;
      }
      const following = this.generation?.version >= 4 && tend(this, a);
      if (!following && ai) {
        if (ai.shelter) a.moving = false;
        else if (ai.next) {
          a.yaw = Math.atan2(a.x - ai.next.x, a.z - ai.next.z);
          a.moving = true;
        } else if (ai.yaw != null) {
          a.yaw = ai.yaw;
          a.moving = ai.moving;
        }
      }
      const speed =
        a.flee > this.elapsed
          ? 2.7
          : ai?.rush
            ? 1.6
            : following
              ? 1.75
              : a.kind === "duck"
                ? 0.35
                : 0.45;
      if (a.moving) {
        const nx = a.x - Math.sin(a.yaw) * speed * dt,
          nz = a.z - Math.cos(a.yaw) * speed * dt;
        if (this.world.loaded(Math.floor(nx), Math.floor(nz))) {
          const y = this.world.top(Math.floor(nx), Math.floor(nz), a.y + 2);
          if (
            Math.abs(y - a.y) <= 1 &&
            (!following ||
              bodyClear(
                this.world,
                nx,
                Math.min(a.y, y),
                nz,
                young(a) ? 0.22 : 0.32,
                young(a) ? 0.66 : 1.08,
              ) ||
              (y === a.y + 1 && bodyClear(this.world, nx, y, nz, 0.32, 1.1))) &&
            bid(this.world.get(Math.floor(nx), y, Math.floor(nz))) !== 35
          ) {
            a.x = nx;
            a.z = nz;
            a.y = y;
          } else a.yaw += 1.6;
        }
      }
      const top = this.world.top(x, z, a.y + 2);
      if (Math.abs(top - a.y) < 2) a.y = top;
    }
  },
};
