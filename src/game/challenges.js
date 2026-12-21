import {
  inZone,
  behindCore,
  guardWindow,
  trialDamage,
  opening,
  feedback,
} from "./trial-rules.js";
import { inFront } from "./equipment.js";
import { borders } from "./borders.js";
import {
  on,
  distance,
  leaveFight,
  power,
  camp,
  gain,
  sparkle,
  trials,
  craftJourney,
} from "./campaign.js";
import { occupied, rayBox } from "./physics.js";
import { freshCreatures } from "./creatures.js";
import { ITEMS } from "../data/items.js";

// A move locks its footprint at the start of the warning. Rendering and contact
// tests use the same circles. A missed move still opens the full recovery window.
const moves = [
  [
    ["伞帽弹跳", "near"],
    ["孢子雨", "drop"],
  ],
  [
    ["琥珀冲刺", "line"],
    ["沙丘涟漪", "near"],
    ["双子金沙", "pair"],
  ],
  [
    ["青藤夹道", "rows"],
    ["种子连珠", "line"],
    ["花苞绽放", "drop"],
  ],
  [
    ["雪铃冰环", "ring"],
    ["雪球落点", "drop"],
    ["冰河滑步", "line"],
  ],
  [
    ["巨掌拍地", "near"],
    ["星岩抛投", "drop"],
    ["飞星雨", "pair"],
  ],
  [
    ["双星交汇", "pair"],
    ["水晶回声", "ring"],
    ["星河流转", "rows"],
  ],
];
export function arena(g, i) {
  const site = g.world.sites?.[trials[i].site];
  if (!site) return;
  const x = site.x + 0.5,
    y = site.y + 1,
    z = site.z + [0.5, 0.5, 0.5, 0.5, 0.5, 6.5][i];
  return { x, y, z, stone: { x: x + 1.5, y, z: z + 3 } };
}
export function markers(g) {
  if (!on(g)) return [];
  if (g.fight) {
    const f = g.fight;
    return [
      {
        type: "boss",
        name: trials[f.i].name,
        ref: f,
        x: f.x,
        y: f.y,
        z: f.z,
        box: [-1, 0, -0.95, 1, f.i === 4 ? 3.75 : 3.1, 0.95],
      },
    ];
  }
  const points = [];
  for (const { i, name } of trials) {
    const a = arena(g, i);
    if (a && distance(g.player.p, a.stone) < 36)
      points.push({
        ...a.stone,
        i,
        name: name + " · 星碑",
        type: "stele",
        box: [-0.58, 0, -0.52, 0.58, 2.25, 0.52],
      });
  }
  return points;
}
export function strength(g, i, hard = false) {
  const shields =
    i === 4 ? 4 - g.campaign.wins.slice(0, 4).filter(Boolean).length : 0;
  return {
    max: Math.round(
      [105, 177, 264, 384, 504, 630][i] *
        (hard ? 1.5 : 1) *
        (1 + 0.22 * shields),
    ),
    damage:
      [5, 6.5, 8, 10, 13, 15][i] * (hard ? 1.35 : 1) * (1 + 0.18 * shields),
  };
}
export function locked(g, i) {
  const c = g.campaign;
  if (i === 4 && !c.key) return "集齐四块星图，在手记合成石像钥匙";
  if (i && !c.wins[i - 1]) return "先去找" + trials[i - 1].name;
  if (c.wins[i] && !c.wins[4])
    return "星碑已点亮，下一站 " + trials[c.wins.indexOf(false)].region;
  return "";
}
export function beginTrial(g, i, hard = false) {
  if (!on(g) || g.fight || !trials[i]) return;
  const a = arena(g, i),
    c = g.campaign;
  if (!a || distance(g.player.p, a.stone) > 5) return;
  const msg = locked(g, i);
  if (msg || (hard && (!c.wins[4] || !c.wins[i]))) {
    g.tell(msg || "还没解锁困难再战");
    return;
  }
  if (!c.rank) {
    g.tell("先合成木板，打开手记领取剑甲。");
    return;
  }
  if (i === 4 && !g.slots.some((s) => s?.id === 316)) {
    g.tell("在手记补齐弦月弓再来吧！");
    return;
  }
  const m = c.memory[i],
    stats = strength(g, i, hard),
    hp =
      m?.until > Date.now() && m.hard === hard
        ? Math.min(m.hp, stats.max)
        : stats.max;
  const p = g.player.p;
  g.barrier = null;
  g.guardStart = -Infinity;
  g.fight = {
    ...a,
    ...stats,
    i,
    hp,
    hard,
    baseY: a.y,
    yaw: Math.atan2(a.x - p.x, a.z - p.z),
    state: "idle",
    left: 1.3,
    cycle: 0,
    marks: [],
    hitFlash: 0,
    phase: 1,
  };
  if (i === 4 && hp <= stats.max / 2 && m?.phase === 2) {
    g.fight.phase = 2;
    if (m.air) fly(g, g.fight);
  }
  if (g.player.grounded) camp(g, { ...p });
  g.emit("trial");
  g.audio.sound("bell", i % 3);
  g.changed();
}
function mark(f, p) {
  const dx = p.x - f.x,
    dz = p.z - f.z,
    d = Math.hypot(dx, dz) || 1,
    ux = dx / d,
    uz = dz / d;
  const sequence = moves[f.i];
  const [name, shape] =
    sequence[f.air ? 2 : f.cycle % (f.i === 4 ? 2 : sequence.length)];
  f.name = name;
  f.shape = shape;
  f.marks = [];
  const circle = (x, z, r) => f.marks.push({ x, y: f.baseY + 0.045, z, r });
  if (shape === "near") circle(f.x, f.z, 3.3);
  if (shape === "drop") circle(p.x, p.z, 1.85);
  if (shape === "pair")
    for (const s of [-1, 1]) circle(p.x + s * uz, p.z - s * ux, 1.55);
  if (shape === "line")
    for (let k = 1; k <= 6; k++) circle(f.x + ux * k, f.z + uz * k, 1.17);
  if (shape === "rows")
    for (const s of [-1, 1])
      for (const k of [-2, 0, 2])
        circle(p.x + 2 * s * uz + k * ux, p.z - 2 * s * ux + k * uz, 1.12);
  if (shape === "ring")
    for (let k = 0; k < 8; k++)
      circle(
        f.x + 3 * Math.cos((k * Math.PI) / 4),
        f.z + 3 * Math.sin((k * Math.PI) / 4),
        1.35,
      );
}
function fly(g, f) {
  f.phase = 2;
  f.air = true;
  f.y = f.baseY + 2.05;
  f.state = "idle";
  f.left = 1.6;
  f.marks = [];
  for (const sign of [-1, 1]) {
    if (g.mobs.filter((m) => !["puff", "sprout"].includes(m.kind)).length >= 8)
      break;
    const [m] = freshCreatures([
      {
        uid: "star-" + g.mobSerial++,
        kind: "tuft",
        x: f.x + 2.6 * sign,
        z: f.z + 1,
        y: f.baseY,
        yaw: 0,
        hp: 15,
      },
    ]);
    m.summoned = true;
    g.mobs.push(m);
  }
  g.audio.sound("balloon");
}
function victory(g, f) {
  const c = g.campaign,
    i = f.i,
    first = !c.wins[i];
  c.wins[i] = true;
  c.hard[i] ||= f.hard;
  c.losses[i] = 0;
  c.memory[i] = null;
  g.fight = null;
  g.mobs = g.mobs.filter((m) => !m.summoned);
  sparkle(g, f, true);
  g.audio.sound("reward");
  c.coins += first ? 40 : 12;
  gain(g, first ? 190 : 35);
  if (first) {
    const log = g.exploration.bosses;
    log.defeated.push("guardian-" + i);
    if (i < 4) log.fragments.push("star-" + i);
    g.trailIndex = trials[i + 1]?.site ?? null;
    if (i === 4) {
      c.pet = true;
      g.petPos = { x: f.x, y: f.y + 1, z: f.z };
      craftJourney(g, "cape");
    }
    if (i === 5) c.ending = true;
  }
  g.tell(
    first
      ? [
          "星图 +1 · 轻沙鞋到手！去琥珀沙海",
          "星图 +1 · 用翠叶梳穿过藤墙",
          "星图 +1 · 踏冰钉能帮你上山",
          "集齐星图！在手记合成石像钥匙",
          "晴野守护者！小石灵愿意跟你回家",
          "六颗星都亮啦！打开手记看结局",
        ][i]
      : "再战成功！星币 +12",
  );
  g.changed();
  g.emit("checkpoint", "胜利");
}
export function hitTrial(g, h) {
  const f = g.fight;
  if (!f || g.attackCooldown > 0) return;
  const item = ITEMS[g.current()?.id],
    bow = item?.tool === "bow";
  g.attackCooldown = bow ? 0.5 : 0.34;
  g.visuals.action?.(null, "attack");

  if (!bow && item?.tool !== "sword") {
    g.emit("action", { hit: false });
    feedback(g, f, "tool");
    return;
  }
  if (bow) {
    g.rayStar = { from: g.player.eye(), to: h.point, t: g.elapsed };
    g.audio.sound("bell", 1);
  }
  const behind = behindCore(f, g.player.p);
  if (f.air) {
    const eye = g.player.eye(),
      dir = {
        x: h.point.x - eye.x,
        y: h.point.y - eye.y,
        z: h.point.z - eye.z,
      };
    const gem = rayBox(
      eye,
      dir,
      f.x,
      f.y,
      f.z,
      [-0.72, 2.48, -0.68, 0.72, 3.95, 0.68],
      4,
    );
    if (!bow || !gem) {
      g.emit("action", { hit: false });
      feedback(g, f, "gem");
      return;
    }
    f.air = false;
    f.y = f.baseY;
    f.marks = [];
    opening(g, f, 4);
    g.attackCooldown = 0.35;
    g.visuals.burst(f.x - 0.5, f.y + 2, f.z - 0.5, "#ffd459", 20);
  } else if (f.state !== "stun" || (f.i === 4 && f.phase === 1 && !behind)) {
    g.emit("action", { hit: false });
    feedback(g, f, f.state === "stun" ? "back" : "closed");
    g.audio.sound("shield");
    return;
  }
  const ratio = power(g) / trials[f.i].power;
  const base = bow ? 3 + g.campaign.rank * 3 : item.damage;
  const amount = Math.min(
    f.hp,
    trialDamage(base, ratio, g.campaign.difficulty === "gentle"),
  );
  feedback(g, f, "hit", amount);
  g.emit("action", { hit: true });
  f.hp = Math.max(0, f.hp - amount);
  f.hitFlash = 0.14;
  g.audio.sound("impact");
  g.visuals.burst(
    h.point.x - 0.5,
    h.point.y - 0.5,
    h.point.z - 0.5,
    "#ffdb55",
    6,
  );
  g.wear();
  if (f.i === 4 && f.phase === 1 && f.hp <= f.max / 2) fly(g, f);
  if (f.hp <= 0) victory(g, f);
  g.changed();
}
export function tickChallenges(g, dt) {
  if (!on(g)) return;
  borders(g, dt);
  g.stars = g.stars.filter((s) => g.elapsed - s.t < 1.45);
  g.campaign.ward = Math.max(0, g.campaign.ward - dt);
  if (g.push) {
    const k = g.push,
      p = g.player.p,
      target = { ...p, x: p.x + k.x * dt, z: p.z + k.z * dt };
    if (!occupied(g.world, target)) Object.assign(p, target);
    if ((k.time -= dt) <= 0) g.push = null;
  }
  const f = g.fight,
    p = g.player.p;
  if (!f) return;
  if (distance(f, p) > 15) {
    leaveFight(g);
    g.tell("离开场地，星碑暂时记住了进度。");
    return;
  }
  f.hitFlash -= dt;
  f.left -= dt;
  if (f.state === "idle") f.yaw = Math.atan2(f.x - p.x, f.z - p.z);
  if (f.left > 0) return;
  if (f.state === "idle") {
    f.perfect = false;
    mark(f, p);
    f.state = "warn";
    f.left = f.duration =
      (g.campaign.difficulty === "gentle" ? 2.25 : 1.48) * (f.hard ? 0.82 : 1);
    g.audio.sound("windup");
  } else if (f.state === "warn") {
    f.state = "cast";
    f.left = 0.36;
    g.audio.sound("impact");
    if (inZone(f, p)) {
      const block = g.blocking && g.equipment.offhand && inFront(g.player, f);
      if (block && g.elapsed - g.guardStart <= guardWindow(g)) {
        f.perfect = true;
        feedback(g, f, "perfect");
        g.audio.sound("perfect");
        g.emit("blocked");
        g.visuals.burst(p.x - 0.5, p.y + 0.5, p.z - 0.5, "#70f6ca", 7);
      } else if (
        g.receiveCreatureHit(
          f.damage * Math.max(1, Math.min(3, trials[f.i].power / power(g))),
          f,
        ) &&
        block
      )
        feedback(g, f, "guard");
    } else feedback(g, f, "safe");
  } else if (f.state === "cast") {
    opening(g, f, f.i === 4 ? 3.4 : 2.25);
    g.audio.sound("bell", 2);
  } else {
    f.cycle++;
    f.state = "idle";
    f.left = 0.95;
  }
}
