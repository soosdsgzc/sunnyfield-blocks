import { bid, addItems } from "../data/index.js";
import { people } from "./town.js";
import { level } from "./pets.js";
export function advanceLife(g) {
  if (typeof Worker === "undefined" || typeof __LIFE__ === "undefined") return;
  const w = g.world,
    p = g.player.p;
  let l = g.life;
  if (!l) {
    const url = URL.createObjectURL(
      new Blob([__LIFE__], { type: "text/javascript" }),
    );
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    l = g.life = {
      worker,
      cache: new Map(),
      jobs: 0,
      helloAt: 0,
      act: new WeakMap(),
    };
    worker.onmessage = ({ data }) => {
      if (g.life !== l) return;
      l.busy = false;
      l.jobs++;
      data.animals.forEach((a, i) => l.act.set(l.current[i], a));
      for (const r of data.residents) {
        const m = g.residents.find((m) => m.i === r.i);
        if (!m || m.phase !== r.phase) continue;
        if (r.path && !m.path.length) {
          m.path = r.path;
          m.retry = r.path.length ? 0 : 1;
        }
        if (
          r.hello != null &&
          !m.asleep &&
          g.elapsed >= l.helloAt &&
          Math.hypot(m.x - p.x, m.z - p.z) < 10
        ) {
          g.tell(
            people[m.i].name + "说：" + people[r.hello].name + "，你好呀！",
          );
          l.helloAt = g.elapsed + 40;
        }
      }
    };
  }
  if (l.busy || l.due > g.elapsed) return;
  const keep = [],
    add = [];
  if (l.changed !== w.changed) l.cache.clear();
  l.changed = w.changed;
  for (const [k, c] of w.chunks) {
    if (
      !c.data ||
      Math.abs(c.cx - Math.floor(p.x / 16)) > 3 ||
      Math.abs(c.cz - Math.floor(p.z / 16)) > 3
    )
      continue;
    keep.push(k);
    if (l.cache.get(k) !== c.data) {
      l.cache.set(k, c.data);
      add.push([k, c.data]);
    }
  }
  for (const k of l.cache.keys()) if (!keep.includes(k)) l.cache.delete(k);
  l.current = g.animals
    .filter((a) => a.tamed || Math.hypot(a.x - p.x, a.z - p.z) < 40)
    .sort((a, b) => +!!b.tamed - +!!a.tamed)
    .slice(0, 24);
  l.due = g.elapsed + 0.32;
  l.busy = true;
  const residents = (g.residents || [])
    .slice(0, 3)
    .map(({ x, y, z, i, phase, asleep, planTo, path }) => ({
      x,
      y,
      z,
      i,
      phase,
      asleep,
      dest: !asleep && !path.length ? planTo : null,
    }));
  l.worker.postMessage({
    keep,
    add,
    p: { ...p },
    elapsed: g.elapsed,
    time: g.time,
    rain: g.rain,
    animals: l.current,
    residents,
  });
}
export function assist(g, a) {
  if (!a.tamed || !a.following || a.restUntil > g.elapsed) return;
  const n = level(a);
  if (n > (a.lastLevel || 1)) {
    g.tell((a.nickname || "伙伴") + "升到 " + n + " 级啦！");
    g.audio.sound("reward");
  }
  a.lastLevel = n;
  if (n >= 3)
    for (const d of g.drops) {
      if (
        d.n > 0 &&
        Math.hypot(a.x - d.x, a.z - d.z, a.y - d.y) < 2.6 &&
        Math.hypot(a.x - g.player.p.x, a.z - g.player.p.z) < 10
      ) {
        const left = addItems(g.slots, d.id, d.n, d.dur);
        if (left !== d.n) {
          d.n = left;
          if (!left) g.drops.splice(g.drops.indexOf(d), 1);
          g.changed();
          g.audio.sound("pickup");
          g.tell("伙伴帮你捡到了东西");
        }
        break;
      }
    }
  if (n < 4 || a.sniffAt > g.elapsed) return;
  a.sniffAt = g.elapsed + 6;
  const x = Math.floor(a.x),
    y = Math.floor(a.y),
    z = Math.floor(a.z);
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++)
      for (let k = -3; k <= 2; k++)
        if (
          [15, 16, 17, 84, 85, 86, 87, 88].includes(
            bid(g.world.get(x + i, y + k, z + j)),
          )
        ) {
          g.tell("伙伴发现附近有矿石！");
          a.sniffAt = g.elapsed + 40;
          return;
        }
}
