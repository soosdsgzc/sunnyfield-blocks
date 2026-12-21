import { animalBox, young } from "./ranch.js";
import {
  on,
  loadCampaign,
  campaignSave,
  nudge,
  gain,
  sparkle,
} from "./campaign.js";
import { tickChallenges, beginTrial, markers } from "./challenges.js";
import { byKind } from "../data/expedition.js";
import { TEXT } from "../ui/text.js";
import { ITEMS, stack, addItems, bid } from "../data/index.js";
import {
  CREATURES,
  freshCreatures,
  savedCreatures,
  bodyClear,
  updateCreatures,
} from "./creatures.js";
import {
  freshEquipment,
  equipmentStats,
  incomingDamage,
  inFront,
  weaponDamage,
} from "./equipment.js";
import { freshSecret, ridePosition, nearSky } from "../world/sky-secret.js";
import { groundHeight } from "../world/terrain.js";
import { viewEntityHit } from "../render/camera-rig.js";
export const adventure = {
  loadAdventure(save) {
    this.equipment = freshEquipment(save?.equipment);
    this.mobs = freshCreatures(save?.mobs);
    loadCampaign(this, save?.campaign);
    this.mobSerial = Math.max(
      this.mobs.length,
      Math.floor(save?.mobSerial || 0),
    );
    this.mobSpawnClock = 0;
    this.secret = freshSecret(save?.secret);
    this.skyRide = null;
    this.attackCooldown = 0;
    this.blocking = false;
    this.inspection = null;
    this.skyProtection =
      this.player.p.y > this.sky.y - 5 && nearSky(this.player.p);
  },
  adventureSave() {
    return {
      equipment: structuredClone(this.equipment),
      campaign: campaignSave(this),
      mobs: savedCreatures(this.mobs.filter((m) => !m.summoned)),
      mobSerial: this.mobSerial,
      secret: { ...this.secret },
    };
  },
  equipIndex(index) {
    const s = this.slots[index],
      key = ITEMS[s?.id]?.equipSlot;
    if (!key || !s.dur) return false;
    this.slots[index] = this.equipment[key];
    this.equipment[key] = s;
    this.audio.sound("equip");
    this.tell(TEXT.ADVENTURE_001 + ITEMS[s.id].name);
    this.changed();
    return true;
  },
  unequip(key) {
    const s = this.equipment[key];
    if (!s) return false;
    const copy = this.slots.map((s) => (s ? { ...s } : null));
    if (addItems(copy, s.id, 1, s.dur)) {
      this.tell(TEXT.ADVENTURE_002);
      return false;
    }
    this.slots = copy;
    this.equipment[key] = null;
    this.audio.sound("equip");
    this.changed();
    return true;
  },
  wearEquipment(key, n = 1) {
    if (this.mode === "creative") return;
    const s = this.equipment[key];
    if (s && (s.dur -= n) <= 0) {
      this.tell(ITEMS[s.id].name + TEXT.ADVENTURE_003);
      this.equipment[key] = null;
      this.audio.sound("break");
    }
    this.changed();
  },
  receiveCreatureHit(base, m) {
    if (
      this.mode !== "survival" ||
      this.exhausted ||
      this.vitals.invulnerable > 0
    )
      return false;
    const blocked =
        this.blocking && this.equipment.offhand && inFront(this.player, m),
      stats = equipmentStats(this.equipment);
    this.hurt(
      incomingDamage(base, stats.defense, blocked) *
        (this.campaign?.difficulty === "gentle" ? 0.5 : 1) *
        (this.campaign?.ward > 0 ? 0.35 : 1),
      blocked ? TEXT.ADVENTURE_004 : TEXT.ADVENTURE_005,
    );
    for (const key of ["head", "body", "feet"])
      if (this.equipment[key]) this.wearEquipment(key);
    if (!blocked && !this.exhausted) nudge(this, m);
    if (blocked) {
      this.wearEquipment("offhand", 2);
      this.audio.sound("shield");
      this.emit("blocked");
    }
    return true;
  },
  interactables() {
    const list = this.mobs
      .filter((m) => m.hp > 0)
      .map((m) => {
        const d = CREATURES[m.kind];
        return {
          type: "creature",
          ref: m,
          name: d.name,
          ...m,
          box: [-d.radius, 0, -d.radius, d.radius, d.height, d.radius],
        };
      });
    for (const a of this.animals)
      if (a !== this.mount)
        list.push({
          type: "animal",
          ref: a,
          name: young(a)
            ? a.kind === "duck"
              ? "金绒鸭宝宝"
              : "奶绒羊宝宝"
            : a.nickname ||
              byKind[a.kind]?.friend ||
              (a.kind === "sheep" ? TEXT.ADVENTURE_006 : TEXT.ADVENTURE_007),
          ...a,
          box: animalBox(a),
        });
    const ground = this.groundStation();
    list.push(
      {
        type: "station",
        name: TEXT.ADVENTURE_008,
        ...ground,
        box: [-0.85, 0, -0.85, 0.85, 3.5, 0.85],
      },
      {
        type: "return",
        name: TEXT.ADVENTURE_009,
        ...this.sky.return,
        box: [-0.7, 0, -0.7, 0.7, 3.5, 0.7],
      },
      {
        type: "egg",
        name: this.secret.claimed ? TEXT.ADVENTURE_010 : TEXT.ADVENTURE_011,
        ...this.sky.egg,
        box: [-0.65, 0, -0.65, 0.65, 1.65, 0.65],
      },
    );
    this.sky.bells.forEach((p, index) =>
      list.push({
        type: "bell",
        name: [TEXT.ADVENTURE_012, TEXT.ADVENTURE_013, TEXT.ADVENTURE_014][
          index
        ],
        index,
        ...p,
        box: [-0.6, 0, -0.6, 0.6, 2.2, 0.6],
      }),
    );
    list.push(...markers(this));
    for (const m of this.residents || [])
      if (!m.asleep)
        list.push({
          type: "resident",
          ref: m,
          ...m,
          box: [-0.42, 0, -0.42, 0.42, 1.84, 0.42],
        });
    return list;
  },
  inspect(ray = null, reach = 16) {
    return viewEntityHit(
      this.world,
      this.player,
      this.view,
      this.interactables(),
      reach,
      ray,
    );
  },
  attackCreature(hit) {
    if (hit.entity.ref.hp <= 0 || this.attackCooldown > 0) return false;
    this.attackCooldown = 0.42;
    this.blocking = false;
    this.visuals.action?.(null, "attack");
    this.emit("action", { hit: true });
    const m = hit.entity.ref,
      d = CREATURES[m.kind];
    if (d.friendly) {
      this.audio.sound("feed");
      if (this.elapsed - (this.lastFriendlyHint || -10) > 3) {
        this.lastFriendlyHint = this.elapsed;
        this.tell(d.name + TEXT.ADVENTURE_015);
      }
      return false;
    }
    const damage = weaponDamage(ITEMS[this.current()?.id]);
    m.hp = Math.max(0, m.hp - damage);
    m.hitFlash = 0.22;
    m.stun = 0.24;
    m.state = "recover";
    m.stateTime = 0;
    const dx = m.x - this.player.p.x,
      dz = m.z - this.player.p.z,
      len = Math.hypot(dx, dz) || 1,
      x = m.x + (dx / len) * 0.3,
      z = m.z + (dz / len) * 0.3;
    if (bodyClear(this.world, x, m.y, z, d.radius, d.height)) {
      m.x = x;
      m.z = z;
    }
    this.wear();
    this.audio.sound("impact");
    this.visuals.burst(
      m.x - 0.5,
      m.y + d.height * 0.5 - 0.5,
      m.z - 0.5,
      d.color,
      10,
    );
    if (m.hp <= 0) {
      if (on(this)) {
        gain(this, 20);
        this.campaign.coins += 4;
        sparkle(this, m);
      }
      m.state = "asleep";
      m.respawnAt = this.elapsed + 100;
      this.stats.defeated = (this.stats.defeated || 0) + 1;
      this.give(m.kind === "guardian" ? 104 : 22, 1, m);
      this.audio.sound("reward");
      this.tell(d.name + TEXT.ADVENTURE_016);
    }
    this.changed();
    return true;
  },
  useAdventure() {
    if (this.skyRide) return true;
    const h = this.inspect(null, 4.5);
    if (!h || h.entity.type === "animal") return false;
    const e = h.entity;
    if (e.type === "resident") {
      this.emit("town", e.ref);
      return true;
    }
    if (e.type === "stele") {
      beginTrial(this, e.i);
      return true;
    }
    if (e.type === "boss") return true;
    if (e.type === "creature") {
      const d = CREATURES[e.kind],
        m = e.ref,
        s = this.current();
      if (!d.friendly) {
        this.tell(
          this.mode === "survival" ? TEXT.ADVENTURE_017 : TEXT.ADVENTURE_018,
        );
        return true;
      }
      if ((e.kind === "puff" ? [110, 111] : [108, 109]).includes(s?.id)) {
        this.consume();
        m.fedUntil = this.elapsed + 8;
        this.stats.fed++;
        this.record("feed");
        this.visuals.burst(m.x - 0.5, m.y + 0.5, m.z - 0.5, "#f2b849", 10);
        this.tell(d.name + TEXT.ADVENTURE_019);
      } else this.tell(d.name + TEXT.ADVENTURE_020 + d.food + "。");
      this.audio.sound("feed");
      return true;
    }
    if (e.type === "station" || e.type === "return") {
      this.startRide(e.type === "station");
      return true;
    }
    if (e.type === "bell") {
      const mask = 1 << e.index;
      if (!(this.secret.bells & mask)) {
        this.secret.bells |= mask;
        this.audio.sound("bell", e.index);
        this.visuals.burst(e.x - 0.5, e.y + 0.8, e.z - 0.5, "#f2b849", 16);
        this.tell(
          TEXT.ADVENTURE_021 +
            [0, 1, 2].filter((i) => this.secret.bells & (1 << i)).length +
            " / 3",
        );
        this.changed();
        this.emit("checkpoint");
      } else this.audio.sound("bell", e.index);
      return true;
    }
    if (e.type === "egg") {
      if (this.secret.claimed) {
        this.tell(TEXT.ADVENTURE_022);
        return true;
      }
      if (this.secret.bells !== 7) {
        this.tell(TEXT.ADVENTURE_023);
        this.audio.sound("bell");
        return true;
      }
      this.secret.claimed = true;
      this.give(260);
      this.give(261);
      this.visuals.burst(e.x - 0.5, e.y + 0.5, e.z - 0.5, "#f2b849", 40);
      this.audio.sound("reward");
      this.changed();
      this.emit("checkpoint");
      this.emit("discovery");
      return true;
    }
    return false;
  },
  occupiedByAdventure(x, y, z, b) {
    return this.interactables().some(
      (e) =>
        e.type !== "animal" &&
        e.box &&
        x + b[3] > e.x + e.box[0] &&
        x + b[0] < e.x + e.box[3] &&
        y + b[4] > e.y + e.box[1] &&
        y + b[1] < e.y + e.box[4] &&
        z + b[5] > e.z + e.box[2] &&
        z + b[2] < e.z + e.box[5],
    );
  },
  groundStation() {
    return {
      ...this.sky.ground,
      y:
        groundHeight(
          Math.floor(this.sky.ground.x),
          Math.floor(this.sky.ground.z),
          this.seed,
          this.mapType,
          this.generation?.version || 1,
        ) + 1,
    };
  },
  groundLanding() {
    const s = this.groundStation();
    for (const [dx, dz] of [
      [0, 2],
      [2, 0],
      [-2, 0],
      [0, -2],
      [3, 2],
      [-3, 2],
      [0, 0],
    ]) {
      const x = s.x + dx,
        z = s.z + dz,
        y = this.world.top(Math.floor(x), Math.floor(z), this.sky.y - 9);
      if (
        bodyClear(this.world, x, y, z, 0.32, 1.8) &&
        bid(this.world.get(Math.floor(x), Math.floor(y), Math.floor(z))) !== 35
      )
        return { x, y, z };
    }
    return { ...this.home };
  },
  skyLanding() {
    const p = this.sky.landing;
    if (!this.world.loaded(Math.floor(p.x), Math.floor(p.z))) return { ...p };
    for (const [dx, dz] of [
      [0, 0],
      [-1, 0],
      [1, 0],
      [0, 1],
      [-2, 1],
      [2, 1],
    ]) {
      const x = p.x + dx,
        z = p.z + dz,
        y = Math.max(
          p.y,
          this.world.top(Math.floor(x), Math.floor(z), this.sky.y + 7),
        );
      if (bodyClear(this.world, x, y, z, 0.32, 1.8)) return { x, y, z };
    }
    return { ...p, y: this.sky.y + 10 };
  },
  startRide(up) {
    this.skyRide = {
      lift: this.lift,
      from: { ...this.player.p },
      to: up ? this.skyLanding() : this.groundLanding(),
      up,
      elapsed: 0,
    };
    this.player.flying = false;
    this.player.v = { x: 0, y: 0, z: 0 };
    this.mine = null;
    this.target = null;
    this.inspection = null;
    this.blocking = false;
    this.audio.sound("balloon");
    this.tell(up ? TEXT.ADVENTURE_024 : TEXT.ADVENTURE_025);
  },
  tickAdventure(dt) {
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.skyRide) {
      const ride = this.skyRide;
      ride.elapsed += dt;
      Object.assign(this.player.p, ridePosition(ride, ride.elapsed));
      this.player.v = { x: 0, y: 0, z: 0 };
      this.player.swimming = this.player.underwater = false;
      this.player.grounded = false;
      this.fallPeak = this.player.p.y;
      this.visuals.target(null);
      if (ride.elapsed >= 7) {
        if (ride.up) ride.to = this.skyLanding();
        Object.assign(this.player.p, ride.to);
        this.fallPeak = ride.to.y;
        this.skyProtection = ride.up;
        this.secret.visited ||= ride.up;
        this.vitals.invulnerable = 3;
        this.skyRide = null;
        this.changed();
        this.emit("checkpoint");
        this.tell(ride.up ? TEXT.ADVENTURE_026 : TEXT.ADVENTURE_027);
      }
      return true;
    }
    if (this.skyProtection && this.player.p.y < this.sky.y - 3) {
      this.player.reset(this.groundLanding());
      this.fallPeak = this.player.p.y;
      this.skyProtection = false;
      this.vitals.invulnerable = 3;
      this.audio.sound("balloon");
      this.tell(TEXT.ADVENTURE_028);
    }
    tickChallenges(this, dt);
    updateCreatures(this, dt);
    return false;
  },
  fallDamage(amount) {
    return amount * (1 - equipmentStats(this.equipment).fallReduction);
  },
};
