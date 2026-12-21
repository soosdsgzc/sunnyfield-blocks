import { supportY, visibleTo } from "./creatures.js";
export const fodder = (id) => [108, 109, 110, 111, 323, 324, 325].includes(id);
const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const young = (a) => a.growAt > 0;
export function animalBox(a) {
  if (a.kind === "pony") return [-0.52, 0, -0.82, 0.52, 1.82, 0.82];
  const box = [-0.5, 0, -0.65, 0.5, a.kind === "sheep" ? 1.1 : 0.8, 0.65];
  return young(a) ? box.map((x) => x * 0.62) : box;
}
export function careHint(g, a) {
  if (young(a)) return "宝宝 · 喂食快长大";
  if (a.eggAt <= g.elapsed && a.eggAt > 0) return "收一枚暖窝蛋";
  if (a.readyUntil > g.elapsed)
    return (
      "再喂一只" +
      (a.kind === "duck" ? "鸭" : "羊") +
      " · " +
      Math.ceil(a.readyUntil - g.elapsed) +
      "秒"
    );
  if (a.coolUntil > g.elapsed)
    return "休息中 · " + Math.ceil(a.coolUntil - g.elapsed) + "秒";
  if (a.kind === "sheep" && g.current()?.id === 113)
    return a.shorn ? "羊毛在长啦" : "剪羊毛";
  return "喂麦子或蔬菜";
}
function room(g, a, b) {
  const x0 = (a.x + b.x) / 2,
    z0 = (a.z + b.z) / 2;
  for (let n = 0; n < 12; n++) {
    const angle = (n * Math.PI) / 6,
      x = x0 + Math.sin(angle) * 1.15,
      z = z0 + Math.cos(angle) * 1.15;
    const y = supportY(g.world, x, z, a.y, 1.1, 0.36);
    if (
      y === null ||
      Math.abs(a.y - y) > 0.6 ||
      range(g.player.p, { x, y, z }) < 0.85 ||
      g.animals.some((c) => range(c, { x, y, z }) < 0.8)
    )
      continue;
    if (
      visibleTo(g.world, { x: a.x, y: a.y + 0.5, z: a.z }, { x, y: y + 0.5, z })
    )
      return { x, y, z };
  }
}
export function feedPair(g, a) {
  const t = g.elapsed;
  if (young(a)) {
    a.growAt = Math.max(t, a.growAt - 25);
    return "宝宝又长大了一点！";
  }
  if (a.kind === "duck" && !a.eggAt) a.eggAt = t + 30;
  if (a.coolUntil > t)
    return a.kind === "duck"
      ? "谢谢你！等一会儿再来收蛋吧。"
      : "小羊吃饱啦，羊毛会长得更快。";
  a.readyUntil = t + 45;
  const b = g.animals.find(
    (b) =>
      b !== a &&
      b.kind === a.kind &&
      !young(b) &&
      b.readyUntil > t &&
      range(a, b) < 7 &&
      visibleTo(g.world, { ...a, y: a.y + 0.5 }, { ...b, y: b.y + 0.5 }),
  );
  if (!b)
    return (
      "45 秒内再喂一只附近的" +
      (a.kind === "duck" ? "鸭子，半分钟后来收蛋。" : "羊，就能迎接宝宝！")
    );
  if (g.animals.filter((c) => c.kind === a.kind).length >= 10)
    return "家里已有十只啦，大家一起玩吧！";
  const p = room(g, a, b);
  if (!p) return "附近有点挤，带它们去空地吧！";
  let id = 100;
  while (g.animals.some((c) => c.id === id)) id++;
  g.animals.push({
    ...p,
    id,
    kind: a.kind,
    yaw: a.yaw,
    phase: id * 0.7,
    shorn: false,
    regrow: 0,
    moving: false,
    nextTurn: t + 4,
    growAt: t + 150,
    parent: a.id,
  });
  for (const adult of [a, b]) {
    adult.readyUntil = 0;
    adult.coolUntil = t + 120;
    adult.moving = false;
    adult.nextTurn = t + 6;
  }
  g.visuals.burst(p.x - 0.5, p.y + 0.3, p.z - 0.5, "#ff9c83", 14);
  g.audio.sound("reward");
  return a.kind === "duck" ? "一只金绒鸭宝宝来啦！" : "一只奶绒羊宝宝来啦！";
}
export function tend(g, a) {
  if (young(a) && a.growAt <= g.elapsed) {
    a.growAt = 0;
    delete a.parent;
    g.changed();
  }
  const p = g.player.p,
    d = range(a, p);
  const lure = [108, 109, 323, 324, 325].includes(g.current()?.id) && d < 9;
  const target = lure
    ? p
    : young(a) && g.animals.find((c) => c.id === a.parent);
  if (!target || range(a, target) > 14) return false;
  a.yaw = Math.atan2(a.x - target.x, a.z - target.z);
  a.moving = range(a, target) > (lure ? 2.35 : 1.55);
  a.nextTurn = g.elapsed + 1;
  return true;
}
