import { loadAlbum } from "./album.js";
import { advanceLife } from "./life.js";
import { loadDrawings, loadSteps } from "./construction.js";
import { ghostAt } from "../render/build-ghost.js";
import { initWiring, circuit, driveCart } from "./machines.js";
import { dismount } from "./pets.js";
import { loadAtlas, saveAtlas } from "./atlas.js";
import { initTown, tickTown } from "./town.js";
import { raiseShield } from "./trial-rules.js";
import { hitTrial } from "./challenges.js";
import { lose, leaveFight, restPoint, on } from "./campaign.js";
import { byKind } from "../data/expedition.js";
import { RISE } from "../world/regions.js";
import { skyAt } from "../world/sky-secret.js";
import { SAVE_VERSION, migrateExploration } from "../save/migrations.js";
import { animalsMethods } from "./animals.js";
import { interactionMethods } from "./interaction.js";
import { craftingMethods } from "./crafting.js";
import { questprogressMethods } from "./quest-progress.js";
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
import { Player } from "./player.js";
import { raycast, overlap, rayBox } from "./physics.js";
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
export class Game {
  constructor(world, visuals, audio, emit) {
    this.world = world;
    this.visuals = visuals;
    this.audio = audio;
    this.emit = emit;
    this.player = new Player(world);
    this.slots = inventory();
    this.selected = 0;
    this.entities = {};
    this.mode = "peaceful";
    this.time = 0.32;
    this.elapsed = 0;
    this.mine = null;
    this.drops = [];
    this.animals = [];
    this.physicsQueue = new Set();
    this.fluidQueue = new Set();
    this.leafQueue = [];
    this.lastStep = 0;
    this.tickTime = 0;
    this.uiDirty = true;
    this.stats = { dug: 0, placed: 0, crafted: 0, walked: 0, fed: 0 };
    this.guide = 0;
    this.journey = freshJourney();
    this.vitals = freshVitals();
    this.appearance = normalizeAppearance();
    this.view = "first";
    this.fallPeak = 21;
    this.exhausted = false;
    this.lastNeedWarning = 0;
    this.lastSwim = 0;
  }
  load(save) {
    this.warnEdge = this.edgeCheck = 0;
    this.life?.worker.terminate();
    this.life = null;
    this.id =
      save?.id || `w-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    this.name = save?.name || TEXT.MAIN_017;
    this.seed = save?.seed ?? 240812;
    this.mode = save?.mode || "peaceful";
    this.mapType = normalizeMap(save?.mapType);
    this.generation = save?.generation || { version: save?.format ? 1 : 2 };
    this.lift = this.generation.version >= 3 ? RISE : 0;
    this.sky = skyAt(this.lift);
    this.biome = null;
    this.trailIndex =
      this.generation.version >= 4 &&
      Number.isInteger(save?.trailIndex) &&
      save.trailIndex >= 0 &&
      save.trailIndex < 6
        ? save.trailIndex
        : null;
    this.exploration = migrateExploration(save?.exploration);
    this.navigation = null;
    this.world.reset(
      this.seed,
      save?.edits || [],
      this.mapType,
      this.generation.coast
        ? this.generation.spring
          ? 6
          : 5
        : this.generation.version,
    );
    this.album = loadAlbum(save?.album);
    this.cheers = [];
    this.nextCheer = 0;
    this.sawNight = false;
    this.nearPuzzle = null;
    this.story = [0, 1, 2].map((i) => save?.story?.[i] === true);
    this.slots =
      save?.inventory?.map((s) => (s ? { ...s } : null)) || inventory();
    if (!save?.format) {
      if (this.mode === "creative")
        [1, 9, 11, 3, 18, 30, 34, 26, 33].forEach(
          (id, i) => (this.slots[i] = stack(id, 64)),
        );
      else {
        this.slots[0] = stack(220);
        this.slots[7] = stack(108, 3);
        this.slots[8] = stack(111, 3);
      }
    }
    this.selected = Math.min(8, Math.max(0, save?.selected || 0));
    this.entities = save?.entities ? structuredClone(save.entities) : {};
    this.time = save?.time ?? 0.32;
    this.elapsed = save?.elapsed || 0;
    this.home = save?.home || { x: 2.5, y: 21 + this.lift, z: 7.5 };
    this.player.reset(save?.player || this.home);
    this.player.yaw = save?.player?.yaw ?? 0.32;
    this.player.pitch = save?.player?.pitch ?? -0.07;
    this.stats = {
      dug: 0,
      placed: 0,
      crafted: 0,
      walked: 0,
      fed: 0,
      ...save?.stats,
    };
    this.guide = save?.guide || 0;
    this.journey = freshJourney(save?.journey);
    this.vitals = freshVitals(save?.vitals);
    this.appearance = normalizeAppearance(save?.appearance);
    this.view = ["first", "back", "front"].includes(save?.view)
      ? save.view
      : "first";
    this.fallPeak = this.player.p.y;
    this.exhausted = this.mode === "survival" && this.vitals.health <= 0;
    this.lastNeedWarning = 0;
    this.lastSwim = 0;
    this.drops = (save?.drops || [])
      .filter((d) => ITEMS[d.id] && [d.x, d.y, d.z, d.n].every(Number.isFinite))
      .slice(0, 128);
    this.animals = (
      save?.animals?.length ? save.animals : this.makeAnimals()
    ).filter(
      (a) =>
        (["sheep", "duck"].includes(a.kind) ||
          (this.generation.version >= 4 &&
            Object.hasOwn(byKind, a.kind) &&
            Number.isFinite(a.y))) &&
        [a.x, a.z, a.yaw, a.phase].every(Number.isFinite),
    );
    this.mine = null;
    this.physicsQueue.clear();
    this.fluidQueue.clear();
    this.leafQueue = [];
    this.lastStep = 0;
    this.mount = null;
    this.player.mounted = false;
    for (const a of this.animals) {
      a.love =
        Number.isInteger(a.love) && a.love >= 0 && a.love <= 16 ? a.love : 0;
      a.ribbon =
        Number.isInteger(a.ribbon) && a.ribbon >= 0 && a.ribbon <= 4
          ? a.ribbon
          : 0;
      a.nickname =
        typeof a.nickname === "string" ? a.nickname.slice(0, 10) : "";
    }
    this.buildLog = loadSteps(save?.buildLog);
    this.drawings = loadDrawings(save?.drawings);
    this.atlas = loadAtlas(save?.atlas);
    this.loadAdventure(save);
    initTown(this, save?.town);
    initWiring(this);
    this.world.stream(this.player.p.x, this.player.p.z);
    this.uiDirty = true;
  }

  snapshot(settings = {}) {
    return {
      format: "sunnyfield",
      version: SAVE_VERSION,
      generation: { ...this.generation },
      atlas: saveAtlas(this.atlas),
      drawings: structuredClone(this.drawings),
      buildLog: { version: 1, ...structuredClone(this.buildLog) },
      town: structuredClone(this.town),
      album: structuredClone(this.album),
      story: this.story.slice(),
      trailIndex: this.trailIndex,
      exploration: structuredClone(this.exploration),
      ...this.adventureSave(),
      mapType: this.mapType,
      id: this.id,
      name: this.name,
      seed: this.seed,
      mode: this.mode,
      time: this.time,
      elapsed: this.elapsed,
      updated: Date.now(),
      inventory: this.slots.map((s) => (s ? { ...s } : null)),
      selected: this.selected,
      entities: structuredClone(this.entities),
      edits: [...this.world.edits.values()],
      player: {
        ...(this.skyRide?.from || this.player.p),
        yaw: this.player.yaw,
        pitch: this.player.pitch,
      },
      home: { ...this.home },
      stats: { ...this.stats },
      guide: this.guide,
      journey: structuredClone(this.journey),
      vitals: {
        health: this.vitals.health,
        hunger: this.vitals.hunger,
        air: this.vitals.air,
      },
      appearance: { ...this.appearance },
      view: this.view,
      animals: this.animals.map((a) => ({ ...a })),
      drops: this.drops.map((d) => ({ ...d })),
      settings: { ...settings },
    };
  }

  tell(text) {
    this.emit("toast", text);
  }
  changed() {
    this.uiDirty = true;
    this.emit("changed");
  }

  eat() {
    const s = this.current();
    if (!s || (!ITEMS[s.id]?.nutrition && ![110, 111].includes(s.id)))
      return false;
    if (this.mode === "survival" && this.vitals.hunger >= 19.99) {
      this.tell(TEXT.GAME_016);
      return false;
    }
    const amount = ITEMS[s.id]?.nutrition || (s.id === 110 ? 6 : 4);
    this.consume();
    this.vitals.hunger = Math.min(20, this.vitals.hunger + amount);
    this.visuals.action?.(null, "eat");
    this.audio.sound("eat");
    this.record("eat", s.id);
    this.emit("vitals");
    this.tell(
      this.mode === "survival" ? `吃饱了一点 · 饱食 +${amount}` : TEXT.GAME_017,
    );
    return true;
  }
  hurt(amount, reason) {
    if (
      this.mode !== "survival" ||
      this.exhausted ||
      this.vitals.invulnerable > 0
    )
      return;
    this.vitals.health = Math.max(0, this.vitals.health - amount);
    this.vitals.invulnerable = 0.8;
    this.audio.sound("hurt");
    this.emit("hurt", reason);
    this.emit("vitals");
    this.changed();
    if (this.vitals.health <= 0) this.restNeeded(reason);
  }
  restNeeded(reason) {
    if (this.exhausted) return;
    this.exhausted = true;
    this.mine = null;
    this.emit("rest", lose(this, reason));
    this.emit("checkpoint");
  }
  restAtHome() {
    this.vitals = freshVitals({ health: 20, hunger: 14, air: 12 });
    this.vitals.invulnerable = 3;
    this.exhausted = false;
    this.checkLanding = true;
    this.goHome(restPoint(this));
    this.emit("vitals");
    this.changed();
  }

  setMode(mode) {
    if (!["peaceful", "survival", "creative"].includes(mode)) return;
    leaveFight(this);
    if (on(this)) this.trailIndex = null;
    this.mobs = [];
    this.mode = mode;
    this.navigation = null;
    if (mode !== "creative") this.player.flying = false;
    this.fallPeak = this.player.p.y;
    this.exhausted = false;
    if (mode === "survival" && this.vitals.health <= 0)
      this.vitals = freshVitals();
    this.tell(
      {
        creative: TEXT.GAME_022,
        peaceful: TEXT.GAME_023,
        survival: TEXT.GAME_024,
      }[mode],
    );
    this.emit("mode");
    this.changed();
  }
  goHome(dest = this.home) {
    this.checkLanding = true;
    dismount(this);
    leaveFight(this);
    this.skyRide = null;
    this.skyProtection = false;
    this.player.reset(dest);
    this.fallPeak = this.player.p.y;
    this.world.stream(dest.x, dest.z);
    this.mine = null;
    this.tell(TEXT.GAME_025);
  }

  tick(dt, intent = {}, move = true) {
    if (this.exhausted) return;
    this.time = (this.time + dt / 720) % 1;
    this.elapsed += dt;
    if (
      this.mount &&
      (intent.sneak ||
        this.skyRide ||
        this.player.flying ||
        this.player.swimming ||
        this.fight ||
        this.exhausted ||
        Math.hypot(
          this.mount.x - this.player.p.x,
          this.mount.z - this.player.p.z,
        ) > 8)
    )
      dismount(this);
    this.sneaking = !!intent.sneak;
    raiseShield(this, intent, move);
    if (this.fight && this.blocking)
      intent = { ...intent, primary: false, primaryPressed: false };
    if (move) circuit(this);
    const rideSky = move && this.tickAdventure(dt);
    if (rideSky && this.cart) {
      this.cart = null;
      this.player.cart = false;
    }
    const riding = rideSky || (move && driveCart(this, dt, intent));
    if (move) tickTown(this, dt);
    if (this.exhausted) return;
    if (!move || riding) this.chain = null;
    if (move && !riding) {
      this.repeatBuild(dt, intent);
      const wasGrounded = this.player.grounded,
        wasWater = this.player.swimming,
        moved =
          this.player.step(dt, {
            ...intent,
            forward: (intent.forward || 0) * (this.blocking ? 0.42 : 1),
            side: (intent.side || 0) * (this.blocking ? 0.42 : 1),
            dive: !!intent.run || !!intent.sneak,
            run:
              !this.blocking &&
              intent.run &&
              (this.mode !== "survival" || this.vitals.hunger > 6),
          }) || 0;
      if (this.mount)
        Object.assign(this.mount, this.player.p, {
          yaw: this.player.yaw,
          moving: moved > 0.001,
        });
      this.stats.walked += moved;
      const p = this.player.p;
      if (
        this.player.grounded &&
        !this.player.flying &&
        !this.player.swimming &&
        moved > 0 &&
        this.elapsed > (this.edgeCheck || 0)
      ) {
        this.edgeCheck = this.elapsed + 0.12;
        const speed = Math.hypot(this.player.v.x, this.player.v.z) || 1;
        const x = Math.floor(p.x + (this.player.v.x / speed) * 1.25),
          z = Math.floor(p.z + (this.player.v.z / speed) * 1.25);
        if (
          this.world.loaded(x, z) &&
          p.y - this.world.top(x, z, p.y + 1) > 2.8 &&
          this.elapsed > (this.warnEdge || 0)
        ) {
          this.warnEdge = this.elapsed + 16;
          this.tell("前面有落差，按住 C 慢慢走");
        }
      }
      if (intent.jump && wasGrounded) this.audio.sound("jump");
      if (!wasGrounded && this.player.grounded) this.audio.sound("land");
      if (wasWater !== this.player.swimming) this.audio.sound("water");
      if (
        this.player.grounded &&
        !this.player.swimming &&
        this.player.distance - this.lastStep > 0.64
      ) {
        this.lastStep = this.player.distance;
        this.audio.sound(
          "step",
          bid(
            this.world.get(
              Math.floor(this.player.p.x),
              Math.floor(this.player.p.y - 0.05),
              Math.floor(this.player.p.z),
            ),
          ),
        );
      }
      if (
        this.player.swimming &&
        moved > 0.001 &&
        this.elapsed - this.lastSwim > 0.43
      ) {
        this.lastSwim = this.elapsed;
        this.audio.sound("swim");
      }
      if (this.mode === "survival") {
        if (this.player.swimming) this.fallPeak = this.player.p.y;
        else if (!this.player.grounded)
          this.fallPeak = Math.max(this.fallPeak, this.player.p.y);
        else {
          if (!wasGrounded && this.fallPeak - this.player.p.y > 3)
            this.hurt(
              this.fallDamage(
                Math.ceil(this.fallPeak - this.player.p.y - 3) * 2,
              ),
              TEXT.GAME_026,
            );
          this.fallPeak = this.player.p.y;
        }
        const beforeHunger = this.vitals.hunger,
          underwater = this.player.underwater,
          beforeAir = this.vitals.air,
          damage = stepVitals(this.vitals, dt, {
            running: intent.run && !this.player.swimming && moved > 0,
            underwater: underwater && this.biome?.id !== "reef",
          });
        if (damage) {
          this.audio.sound("hurt");
          this.emit("hurt", underwater ? TEXT.GAME_027 : TEXT.GAME_028);
          if (this.vitals.health <= 0) this.restNeeded(TEXT.GAME_029);
        }
        if (beforeHunger > 6 && this.vitals.hunger <= 6)
          this.tell(TEXT.GAME_030);
        if (beforeAir > 4 && this.vitals.air <= 4) this.tell(TEXT.GAME_031);
        this.emit("vitals");
      }
      if (this.exhausted) return;
      this.inspection = this.inspect(intent.hoverRay);
      const close = this.inspect(null, this.current()?.id === 316 ? 22 : 3.6),
        creature = close?.entity.type === "creature" ? close : null,
        boss = close?.entity.type === "boss";
      if (boss && (intent.primary || intent.primaryPressed))
        hitTrial(this, close);
      const hit =
        close?.entity.type === "resident" ||
        creature ||
        boss ||
        (this.fight &&
          ["bow", "sword"].includes(ITEMS[this.current()?.id]?.tool))
          ? null
          : this.hit();
      this.target = hit;
      let progress = 0;
      if (creature && (intent.primary || intent.primaryPressed))
        this.attackCreature(creature);
      if (intent.primaryPressed && !creature && !boss) {
        const animal = this.animalHit();
        if (
          animal &&
          animal.distance < (hit?.distance ?? 4) &&
          animal.distance < 4
        ) {
          const a = animal.animal;
          if (a.tamed) {
            Object.assign(a, this.home);
            a.restUntil = this.elapsed + 12;
            a.moving = false;
            this.tell("伙伴回家休息一会儿，很快就回来");
          } else {
            a.flee = this.elapsed + 2.5;
            a.moving = true;
            a.yaw = Math.atan2(this.player.p.x - a.x, this.player.p.z - a.z);
          }
          this.mine = null;
          this.audio.sound("feed");
          return;
        }
        this.strike(hit);
      }
      if ((intent.primary || intent.primaryPressed) && hit) {
        const key = `${hit.x},${hit.y},${hit.z}`,
          duration = this.mineTime(hit);
        if (!this.mine || this.mine.key !== key)
          this.mine = { key, progress: 0, chip: 0, idle: 0 };
        this.mine.idle = 0;
        if (Number.isFinite(duration)) {
          this.mine.progress +=
            (intent.primaryPressed ? Math.max(dt, 0.1) : dt) / duration;
          this.mine.chip += dt;
          if (this.mine.chip > 0.19) {
            this.mine.chip = 0;
            this.visuals.action?.(hit, "mine");
            this.audio.sound("chip", hit.id);
          }
          progress = this.mine.progress;
          if (progress >= 1) {
            this.dig(hit);
            progress = 0;
          }
        }
      } else if (this.mine) {
        this.mine.idle += dt;
        if (
          !hit ||
          this.mine.key !== `${hit.x},${hit.y},${hit.z}` ||
          this.mine.idle > 0.6
        )
          this.mine = null;
        else progress = this.mine.progress;
      }
      this.visuals.target(hit, progress);
      ghostAt(this, hit);
    } else {
      this.mine = null;
      this.visuals.target(null);
      ghostAt(this, null);
    }
    for (const e of Object.values(this.entities))
      if (e.type === "furnace") {
        const result = SMELT[e.input?.id],
          room =
            result &&
            (!e.output || (e.output.id === result && e.output.n < 64));
        if (room && !e.burn && e.fuel && FUELS[e.fuel.id]) {
          e.burn = FUELS[e.fuel.id];
          e.totalBurn = e.burn;
          if (--e.fuel.n === 0) e.fuel = null;
          this.changed();
        }
        if (e.burn > 0) {
          e.burn = Math.max(0, e.burn - dt);
          if (room) {
            e.progress = (e.progress || 0) + dt;
            if (e.progress >= 5) {
              e.progress = 0;
              if (--e.input.n === 0) e.input = null;
              if (e.output) e.output.n++;
              else e.output = stack(result);
              this.audio.sound("pickup");
              this.record("smelt", result);
              this.changed();
            }
          } else e.progress = 0;
        } else e.progress = 0;
      }
    this.tickTime += dt;
    if (this.tickTime > 0.18) {
      this.tickTime = 0;
      this.simulateBlocks();
      advanceLife(this);
      this.updateAnimals(0.18);
      this.updateDrops(0.18);
    }
    this.world.pump();
    this.visuals.heldItem(this.current()?.id || 0);
  }

  updateDrops(dt) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age = (d.age || 0) + dt;
      if (this.world.loaded(Math.floor(d.x), Math.floor(d.z))) {
        const ground = this.world.top(
          Math.floor(d.x),
          Math.floor(d.z),
          d.y + 1,
        );
        d.y = Math.max(ground + 0.15, d.y - dt * 3);
        if (
          Math.hypot(
            d.x - this.player.p.x,
            d.y - this.player.p.y - 0.5,
            d.z - this.player.p.z,
          ) < 1.8
        ) {
          const left = addItems(this.slots, d.id, d.n, d.dur);
          if (left < d.n) {
            this.emit("pickup", { name: ITEMS[d.id].name, count: d.n - left });
            this.audio.sound("pickup");
            this.changed();
          }
          d.n = left;
        }
      }
      if (d.n === 0 || d.age > 900) this.drops.splice(i, 1);
    }
  }
}

Object.assign(Game.prototype, adventure);

Object.assign(
  Game.prototype,
  animalsMethods,
  interactionMethods,
  craftingMethods,
  questprogressMethods,
);
