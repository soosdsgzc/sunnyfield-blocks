import { findCreaturePath } from "../game/creatures.js";
import { bid, hash } from "../data/index.js";
const chunks = new Map();
const key = (x, z) => Math.floor(x / 16) + "," + Math.floor(z / 16);
const world = {
  loaded: (x, z) => chunks.has(key(x, z)),
  get(x, y, z) {
    return (
      chunks.get(key(x, z))?.[Math.floor(y) * 256 + (z & 15) * 16 + (x & 15)] ??
      8
    );
  },
};
function path(m, goal, n = 140) {
  const a = Math.atan2(goal.z - m.z, goal.x - m.x),
    d = Math.min(13, Math.hypot(goal.x - m.x, goal.z - m.z));
  for (const turn of d < 12 ? [0] : [0, -0.7, 0.7, -1.3, 1.3]) {
    const target =
      turn === 0 && d < 13
        ? goal
        : { x: m.x + d * Math.cos(a + turn), z: m.z + d * Math.sin(a + turn) };
    const points = findCreaturePath(world, m, target, "guardian", n);
    if (points.length) return points;
  }
  return [];
}
function roof(x, y, z) {
  for (let h = 2; h <= 8; h++) {
    const id = bid(world.get(x, y + h, z));
    if (id && id !== 35 && id !== 8) return true;
  }
  return false;
}
function think(a, d) {
  const { animals, time, elapsed, rain, p } = d;
  const x = Math.floor(a.x),
    y = Math.round(a.y),
    z = Math.floor(a.z);
  if (a.flee > elapsed)
    return { yaw: Math.atan2(p.x - a.x, p.z - a.z), moving: true };
  if (a.tamed && a.following) {
    if (a.love >= 4 && Math.hypot(a.x - p.x, a.z - p.z) > 3)
      return { next: path(a, p, 70)[0] };
    return {};
  }
  if (time < 0.22 || time > 0.77) return { sleep: true };
  if (rain > 0.12) {
    if (roof(x, y, z)) return { shelter: true };
    let best = 180,
      dest;
    for (let i = -9; i <= 9; i++)
      for (let j = -9; j <= 9; j++) {
        const r = i * i + j * j;
        if (
          r < best &&
          world.loaded(x + i, z + j) &&
          roof(x + i, y, z + j) &&
          !world.get(x + i, y, z + j)
        ) {
          best = r;
          dest = { x: x + i + 0.5, z: z + j + 0.5 };
        }
      }
    if (dest) {
      const next = path(a, dest, 95)[0];
      if (next) return { next, rush: true };
    }
  }
  const friends = animals.filter(
    (b) =>
      a.id !== b.id &&
      a.kind === b.kind &&
      Math.hypot(a.x - b.x, a.z - b.z) < 15,
  );
  if (friends.length) {
    const b = friends[0],
      range = Math.hypot(a.x - b.x, a.z - b.z);
    if (range > 4.5)
      return { yaw: Math.atan2(a.x - b.x, a.z - b.z), moving: true };
    if (range < 1)
      return { yaw: Math.atan2(b.x - a.x, b.z - a.z), moving: true };
  }
  const t = Math.floor(elapsed / 5);
  return { yaw: hash(a.id, t) * 6.28, moving: hash(t, a.id, 31) > 0.31 };
}
self.onmessage = ({ data: d }) => {
  for (const k of chunks.keys()) if (!d.keep.includes(k)) chunks.delete(k);
  for (const [k, c] of d.add) chunks.set(k, c);
  const residents = d.residents.map((m) => ({
    i: m.i,
    phase: m.phase,
    path: m.dest ? path(m, m.dest, 200) : null,
    hello: d.residents.find(
      (b) => b.i !== m.i && !b.asleep && Math.hypot(m.x - b.x, m.z - b.z) < 5,
    )?.i,
  }));
  const animals = d.animals.map((a) => think(a, d));
  self.postMessage({ residents, animals });
};
