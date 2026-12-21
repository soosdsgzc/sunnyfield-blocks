import { cropFor } from "../data/garden.js";
import { ARMORY, ITEMS, stack, removeItems, addItems } from "../data/index.js";
export const trials = [
  ["团团伞王", "朝露原野", 50, 0, "轻沙鞋", "绕开橙圈，等伞帽低下来再靠近。"],
  [
    "琥珀角王",
    "琥珀沙海",
    150,
    1,
    "翠叶梳",
    "横着跑出直线，别沿着冲刺路线跑。",
  ],
  [
    "卷叶大师",
    "青藤雨林",
    300,
    2,
    "踏冰钉",
    "两排藤芽之间有空隙，站进去再举盾。",
  ],
  ["铃雪石卫", "白岚群峰", 500, 3, "引星盘", "冰环出现时，靠近中间的空地。"],
  [
    "天穹石像王",
    "流云星环",
    750,
    5,
    "星辰核心",
    "绕到背后点亮核心。升空后用弓瞄准头顶金宝石。",
  ],
  [
    "紫曜回响之心",
    "萤晶回廊",
    950,
    4,
    "星辉砂",
    "紫星一闪，向侧面跑两步，再转身举盾。",
  ],
].map(([name, region, power, site, reward, tip], i) => ({
  i,
  name,
  region,
  power,
  site,
  reward,
  tip,
}));
export const on = (g) =>
  g.mode === "survival" &&
  g.generation?.version >= 4 &&
  !!g.campaign &&
  g.campaign.difficulty !== "off";
const int = (v, max = 999999) =>
  Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0;
const point = (p) =>
  p &&
  [p.x, p.y, p.z].every((v) => Number.isFinite(v) && Math.abs(v) < 1e6) &&
  p.y >= 1 &&
  p.y < 128
    ? { x: p.x, y: p.y, z: p.z }
    : null;
export function loadCampaign(g, s = {}) {
  s = s || {};
  const six = (fn) => trials.map(({ i }) => fn(i));
  const wins = six((i) => s.wins?.[i] === true);
  g.campaign = {
    version: 1,
    difficulty: ["gentle", "normal"].includes(s.difficulty)
      ? s.difficulty
      : "off",
    xp: int(s.xp, 1740),
    coins: int(s.coins),
    stones: int(s.stones),
    ward: int(s.ward, 60),
    wins,
    losses: six((i) => int(s.losses?.[i])),
    hard: six((i) => !!s.hard?.[i]),
    memory: six((i) => {
      const m = s.memory?.[i];
      return m && int(m.hp) && Number.isFinite(m.until) && m.until > Date.now()
        ? {
            hp: int(m.hp),
            until: Math.min(m.until, Date.now() + 1800000),
            hard: !!m.hard,
            phase: m.phase === 2 ? 2 : 1,
            air: !!m.air,
          }
        : null;
    }),
    key: wins.slice(0, 4).every(Boolean) && !!s.key,
    rank: int(s.rank, 6),
    beacon: wins[4] ? point(s.beacon) : null,
    camps: Array.isArray(s.camps)
      ? s.camps.slice(-16).map(point).filter(Boolean)
      : [],
    beds: Array.isArray(s.beds)
      ? s.beds.slice(-16).map(point).filter(Boolean)
      : [],
    pet: wins[4] && s.pet !== false,
    ending: wins[5] && !!s.ending,
  };
  g.fight = null;
  g.checkLanding = false;
  g.rayStar = null;
  g.borderHint = 0;
  g.stars = [];
  g.petPos = null;
  g.push = null;
  g.barrier = null;
  g.lastBarrier = null;
  if (on(g) && g.trailIndex == null)
    g.trailIndex = trials[g.campaign.wins.indexOf(false)]?.site ?? null;
  if (g.mode === "peaceful" || (g.generation?.version >= 4 && !on(g)))
    g.mobs = [];
}
export function campaignSave(g) {
  const c = structuredClone(g.campaign);
  if (g.fight) c.memory[g.fight.i] = remember(g);
  return c;
}
function remember(g) {
  const f = g.fight;
  return {
    hp: Math.ceil(f.hp),
    hard: f.hard,
    phase: f.phase,
    air: f.air,
    until: Date.now() + (g.campaign.difficulty === "gentle" ? 1800000 : 300000),
  };
}
export function leaveFight(g, lost = false) {
  const f = g.fight;
  if (!f) return;
  g.campaign.memory[f.i] = remember(g);
  if (lost) g.campaign.losses[f.i]++;
  g.fight = null;
  g.mobs = g.mobs.filter((m) => !m.summoned);
  g.push = null;
}
export function difficulty(g, d) {
  leaveFight(g);
  g.campaign.difficulty = ["normal", "gentle"].includes(d) ? d : "off";
  g.mobs = [];
  g.mobSpawnClock = 0;
  g.barrier = null;
  g.lastBarrier = null;
  g.trailIndex = on(g)
    ? (trials[g.campaign.wins.indexOf(false)]?.site ?? null)
    : null;
  g.emit("mode");
  g.changed();
  g.emit("checkpoint");
}
export const level = (g) => 1 + Math.floor(g.campaign.xp / 60);
export function power(g) {
  const s = g.current()?.id;
  const weapon = s === 316 ? g.campaign.rank - 1 : ITEMS[s]?.rank;
  return (
    10 * level(g) +
    ((ARMORY[weapon]?.power || 0) +
      (ARMORY[ITEMS[g.equipment.body?.id]?.rank]?.power || 0)) /
      2
  );
}
export function gain(g, n) {
  if (!on(g) || !n) return;
  const prev = level(g);
  g.campaign.xp = Math.min(1740, g.campaign.xp + n);
  if (prev !== level(g)) {
    g.tell("升到 " + level(g) + " 级啦！战力 +10");
    g.audio.sound("upgrade");
  }
  g.changed();
}
export function activity(g, event, id) {
  if (!on(g)) return;
  if (event === "dig")
    gain(
      g,
      id === 42 || cropFor(id)?.first === id - 2
        ? 14
        : [15, 16, 17, 84, 85, 86, 87, 88].includes(id)
          ? 18
          : id === 4
            ? 2
            : 0,
    );
  if (event === "place" && (id === 41 || cropFor(id)?.first === id)) gain(g, 5);
  if (["craft", "smelt"].includes(event)) gain(g, 8);
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const homeAura = (g, p) =>
  g.campaign?.beacon && distance(p, g.campaign.beacon) < 24;
export function restPoint(g) {
  if (!on(g)) return g.home;
  return [g.home, ...g.campaign.beds, ...g.campaign.camps].sort(
    (a, b) => distance(g.player.p, a) - distance(g.player.p, b),
  )[0];
}
export function lose(g, reason) {
  if (!on(g)) return reason;
  const c = g.campaign,
    n = c.difficulty === "gentle" ? 0 : Math.floor(c.coins / 10);
  leaveFight(g, true);
  c.stones++;
  c.coins -= n;
  return (
    (reason?.trim() ? reason.trim() + " · " : "") +
    "经验之石 +1 · " +
    (n ? "星币 −" + n : "星币保留") +
    " · 装备都在"
  );
}
export function camp(g, p) {
  const c = g.campaign;
  if (c.camps.some((a) => distance(p, a) < 3)) return;
  c.camps = [...c.camps.slice(-15), { ...p }];
}
export function craftJourney(g, what) {
  if (!on(g)) return;
  const c = g.campaign,
    bag = structuredClone(g.slots),
    eq = structuredClone(g.equipment),
    p = { ...g.player.p };
  const warn = (t) => {
    g.tell(t);
    return t;
  };
  const full = "背包满啦，先空出几个格子。";
  const wear = (slot, id) => {
    const s = eq[slot];
    if (s && s.id !== id && addItems(bag, s.id, 1, s.dur)) return false;
    eq[slot] = stack(id);
    return true;
  };
  if (what === "kit" || what === "repair") {
    const r = what === "kit" ? c.rank : c.rank - 1,
      a = ARMORY[r];
    if (!a || (r > 0 && !c.wins[r === 5 ? 5 : r - 1]))
      return warn("先带回对应的守关信物。");
    if (
      what === "kit" &&
      !removeItems(bag, a.cost, 1) &&
      !(r === 0 && removeItems(bag, 12, 1))
    )
      return warn("还缺 1 个" + ITEMS[a.cost].name);
    const idx = bag.findIndex(
      (s) => s?.id === a.sword || (r > 0 && s?.id === a.sword - 1),
    );
    if (idx >= 0) bag[idx] = stack(a.sword);
    else if (addItems(bag, a.sword)) return warn(full);
    if (r > 0 && eq.body?.id === a.armor - 1) eq.body = null;
    if (!wear("body", a.armor) || !wear("offhand", 317)) return warn(full);
    if (!bag.some((s) => s?.id === 316) && addItems(bag, 316))
      return warn(full);
    c.rank = r + 1;
    const k = bag.findIndex((s) => s?.id === a.sword);
    if (k < 9) g.selected = k;
    else [bag[k], bag[g.selected]] = [bag[g.selected], bag[k]];
    const bow = bag.findIndex((s) => s?.id === 316);
    if (bow > 8) {
      const j = (g.selected + 1) % 9;
      [bag[bow], bag[j]] = [bag[j], bag[bow]];
    }
  } else if (what === "potion") {
    if (c.stones < 5) return warn("还需 " + (5 - c.stones) + " 颗经验之石");
    c.stones -= 5;
    c.ward = 60;
  } else if (what === "key") {
    if (!c.wins.slice(0, 4).every(Boolean) || c.key) return;
    c.key = true;
  } else if (what === "pet" && c.wins[4]) c.pet = !c.pet;
  else if (what === "cape" && c.wins[4]) {
    if (!wear("cape", 318)) return warn(full);
  } else if (what === "camp" || what === "beacon") {
    if (!g.player.grounded || g.player.swimming || g.fight)
      return warn("请在挑战外，站稳在干地上。");
    if (what === "camp") {
      if (c.camps.some((a) => distance(p, a) < 3))
        return warn("这里已经有营火啦。");
      if (!removeItems(bag, 11, 1) && !removeItems(bag, 12, 1))
        return warn("需要一块木板。");
      camp(g, p);
    } else {
      if (!c.wins[4]) return;
      c.beacon = p;
      for (const [k, e] of Object.entries(g.entities)) {
        const [x, y, z] = k.split(",").map(Number);
        if (e.type === "growth" && homeAura(g, { x, y, z }))
          e.due = Math.min(e.due, g.elapsed + 20);
      }
    }
  } else return;
  g.slots = bag;
  g.equipment = eq;
  g.changed();
  g.audio.sound("equip");
  g.emit("checkpoint");
  return "已完成！";
}
export function sparkle(g, m, large = false) {
  g.stars.push({ x: m.x, y: m.y + 1, z: m.z, t: g.elapsed, large });
}
export function nudge(g, m, speed = 5) {
  const p = g.player.p,
    d = Math.hypot(p.x - m.x, p.z - m.z) || 1;
  g.push = {
    x: ((p.x - m.x) / d) * speed,
    z: ((p.z - m.z) / d) * speed,
    time: 0.22,
  };
}
