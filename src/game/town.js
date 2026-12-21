import { workFarm, loadCoop, stock } from "./cooperative.js";
import { addItems, removeItems, ITEMS, bid } from "../data/index.js";
import { towns } from "../world/regions.js";
import { findCreaturePath, supportY, bodyClear } from "./creatures.js";
// Offers are [item, quantity, coin price]. Negative prices pay the player.
export const people = [
  {
    name: "芽芽",
    role: "菜园师",
    color: "#26896d",
    line: "小苗最喜欢水啦，沿着水渠种一排吧！",
    offers: [
      [9, 2, -3],
      [108, 4, 2],
      [203, 1, 4],
      [320, 2, 2],
      [321, 2, 2],
      [322, 2, 2],
    ],
    orders: [
      ["给菜园修围栏", 11, 6, 7],
      ["花田里的小太阳", 36, 3, 6],
      ["一起吃彩虹饭", 326, 1, 12],
    ],
  },
  {
    name: "栗子",
    role: "面包师",
    color: "#d65e42",
    line: "闻见了吗？今天的第一炉面包出炉了！",
    offers: [
      [109, 3, -4],
      [110, 1, 3],
      [111, 2, 4],
      [323, 2, -2],
      [324, 2, -3],
      [325, 2, -4],
    ],
    orders: [
      ["烤一炉苹果派", 111, 3, 9],
      ["明早的面包", 109, 5, 10],
    ],
  },
  {
    name: "团团",
    role: "牧场主",
    color: "#5969b2",
    line: "带点小麦，去和小羊交朋友吧！",
    offers: [
      [22, 2, -5],
      [109, 2, 4],
      [113, 1, 9],
      [327, 2, -5],
    ],
    orders: [
      ["给小羊铺床", 22, 3, 11],
      ["牧场的石头路", 4, 6, 6],
      ["一起吃早饭", 328, 2, 12],
    ],
  },
];
export function initTown(g, s) {
  const done = people.map((_, i) => {
    const n = s?.done?.[i];
    return Number.isSafeInteger(n) && n >= 0 && n < 1e8 ? n : 0;
  });
  g.town = {
    version: 1,
    done,
    active: Number.isInteger(s?.active) && people[s.active] ? s.active : null,
    pin: s?.pin === true && g.generation.version >= 4,
  };
  g.residents = [];
  g.village = null;
  loadCoop(g.town, s);
  g.workWait = 3;
  g.townScan = 0;
  g.startVillage = null;
}
export function order(g, i) {
  const a = people[i].orders;
  return a[g.town.done[i] % a.length];
}
export function deal(g, m, action) {
  const t = g.town,
    i = m?.i,
    d = people[i];
  if (
    !d ||
    !g.residents.includes(m) ||
    m.asleep ||
    Math.hypot(g.player.p.x - m.x, g.player.p.z - m.z, g.player.p.y - m.y) > 5.5
  )
    return "走近一点，再和我说话吧。";
  if (g.mode === "creative")
    return "创造模式可以聊天，换到和平或生存就能交易啦。";
  let msg;
  if (action === "accept" && t.active === null) {
    t.active = i;
    msg = "接好啦！在暂停菜单的「小镇生活」查看进度。";
  } else if (action === "cancel" && t.active === i) {
    t.active = null;
    msg = "已放下委托，材料还在背包里。";
  } else {
    const deliver = action === "finish" && t.active === i;
    const [, need, n, reward] = order(g, i);
    const baker = action === "loaf" && i === 1;
    if (baker && !stock(g)?.bread) return "这炉卖完了，等下一炉吧。";
    const offer = baker
      ? [110, 1, 1]
      : deliver
        ? [need, n, -reward]
        : Number.isInteger(action) && d.offers[action];
    if (!offer) return "这份委托已经更新啦。";
    const [id, count, cost] = offer,
      bag = structuredClone(g.slots);
    if (g.campaign.coins - cost > 999999)
      return "星币袋装满啦，先去买点东西吧！";
    if (cost > g.campaign.coins) return "星币还不够，试试交材料。";
    if (cost > 0 && addItems(bag, id, count)) return "背包满了，先空出一格吧。";
    if (cost < 0 && !removeItems(bag, id, count))
      return ITEMS[id].name + "还不够，再找找吧。";
    g.slots.splice(0, g.slots.length, ...bag);
    g.campaign.coins -= cost;
    if (baker) stock(g).bread--;
    if (deliver) {
      t.active = null;
      t.done[i]++;
    }
    msg =
      cost > 0
        ? "收到 " + ITEMS[id].name + " × " + count
        : (deliver ? "委托完成！" : "谢谢你！") + " 星币 +" + -cost;
  }
  g.changed();
  g.audio.sound("reward");
  g.emit("checkpoint");
  return msg;
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function townGoal(g) {
  if (!g.town?.pin) return null;
  const m = g.residents.find((m) => m.i === g.town.active && !m.asleep);
  if (m) return { x: m.x - 0.5, z: m.z - 0.5, name: m.name };
  if (g.village) return g.village;
  if (g.startVillage === null) {
    const places = [];
    for (let x = -2; x <= 2; x++)
      for (let z = -2; z <= 2; z++)
        places.push(...towns(4 + x * 16, 3 + z * 16, g.seed, g.mapType));
    g.startVillage =
      places.sort(
        (a, b) => distance(a, g.player.p) - distance(b, g.player.p),
      )[0] || false;
  }
  return g.startVillage;
}
function target(v, i, phase) {
  const h = v.houses[i],
    dx = i - 1;
  const [x, z] =
    phase === "home"
      ? [h.x, h.z + 5]
      : phase === "work"
        ? [
            [v.x - 4, v.z + 26],
            [v.x, v.z + 5],
            [v.x + 9, v.z + 4],
          ][i]
        : [v.x + dx * 3, v.z + 6];
  return { x: x + 0.5, y: v.y + 1, z: z + 0.5 };
}
function create(g, i, phase) {
  const v = g.village,
    p = target(v, i, phase);
  for (const [dx, dz] of [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [2, 0],
    [-2, 0],
  ]) {
    const x = p.x + dx,
      z = p.z + dz,
      y = supportY(g.world, x, z, p.y);
    if (y != null)
      return {
        x,
        y,
        z,
        i,
        name: people[i].name,
        yaw: Math.PI,
        path: [],
        retry: 0,
      };
  }
}
function move(g, m, dest, dt) {
  const w = g.world;
  m.planTo = null;
  m.walk = false;
  if (distance(m, dest) < 0.15) return;
  if (!m.path.length && (m.retry -= dt) <= 0) {
    if (g.life) {
      m.planTo = dest;
      return;
    }
    const k = Math.min(1, 13 / distance(m, dest));
    const end = { x: m.x + (dest.x - m.x) * k, z: m.z + (dest.z - m.z) * k };
    m.path = findCreaturePath(w, m, end, "guardian", 200);
    // A long walk may project the temporary goal inside the well or a wall.
    if (!m.path.length && k < 1) {
      for (const turn of [-0.7, 0.7, -1.3, 1.3]) {
        const angle = Math.atan2(dest.z - m.z, dest.x - m.x) + turn;
        m.path = findCreaturePath(
          w,
          m,
          { x: m.x + 10 * Math.cos(angle), z: m.z + 10 * Math.sin(angle) },
          "guardian",
          85,
        );
        if (m.path.length) break;
      }
    }
    m.retry = m.path.length ? 0 : 2;
  }
  const next = m.path[0];
  if (!next) return;
  const k = Math.min(1, (dt * 1.85) / Math.max(0.001, distance(m, next)));
  const x = m.x + (next.x - m.x) * k,
    z = m.z + (next.z - m.z) * k;
  const y = supportY(w, x, z, m.y);
  if (y === null || !bodyClear(w, x, y, z)) {
    m.path = [];
    m.retry = 1;
    return;
  }
  m.yaw = Math.atan2(m.x - next.x, m.z - next.z);
  Object.assign(m, { x, y, z, walk: true });
  if (k === 1) m.path.shift();
}
export function tickTown(g, dt) {
  if (g.generation.version < 4) return;
  const t = g.time,
    p = g.player.p,
    night = t < 0.23 || t >= 0.76;
  const phase =
    night || t >= 0.66 ? "home" : t >= 0.36 && t < 0.49 ? "work" : "fair";
  if ((g.townScan -= dt) <= 0) {
    g.townScan = 0.7;
    const v = [...g.world.features.values()].find(
      (f) => f.type === "village" && distance(p, f) < 72,
    );
    if (v?.id !== g.village?.id) {
      g.residents = [];
      g.village = v;
      g.workWait = 3;
    }
    if (!v) return;
    g.residents = g.residents.filter((m) =>
      g.world.loaded(Math.floor(m.x), Math.floor(m.z)),
    );
    for (let i = 0; i < 3; i++)
      if (!g.residents.some((m) => m.i === i)) {
        const m = create(g, i, phase);
        if (m) g.residents.push(m);
      }
  }
  for (const m of g.residents) {
    const v = g.village,
      h = v.houses[m.i],
      dest = target(v, m.i, phase);
    if (m.phase !== phase) {
      m.phase = phase;
      m.path = [];
      m.retry = 0;
    }
    const hasBed =
      bid(g.world.get(h.x - 1, v.y + 1, h.z)) === 33 &&
      bid(g.world.get(h.x - 1, v.y + 1, h.z - 1)) === 44;
    m.asleep =
      night &&
      distance(m, dest) < 1.6 &&
      hasBed &&
      [0, 1, 2, 3, 4].every((dz) =>
        [1, 2].every((dy) => {
          const id = bid(g.world.get(h.x, v.y + dy, h.z + dz));
          return id === 0 || id === 26 || id === 43;
        }),
      ) &&
      bodyClear(g.world, h.x - 0.5, v.y + 1.65, h.z, 0.34, 0.65);
    m.walk = false;
    m.working = false;
    if (m.asleep) continue;
    if (!night && distance(m, p) < 3.4 && Math.abs(p.y - m.y) < 2.5)
      m.yaw = Math.atan2(m.x - p.x, m.z - p.z);
    else {
      move(g, m, dest, dt);
      if (!m.walk) m.yaw = Math.PI;
    }
    m.working = phase === "work" && !m.walk && distance(m, dest) < 0.3;
  }
  workFarm(g, dt);
}
