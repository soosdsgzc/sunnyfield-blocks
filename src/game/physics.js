export { Player } from "./player.js";
import {
  BODY,
  EYE,
  RADIUS,
  HEIGHT,
  BLOCKS,
  bid,
  boxes,
} from "../data/index.js";
const EPS = 1e-5;
export function overlap(p, x, y, z, box = [0, 0, 0, 1, 1, 1], height = BODY) {
  return (
    p.x + RADIUS > x + box[0] + EPS &&
    p.x - RADIUS < x + box[3] - EPS &&
    p.y + height > y + box[1] + EPS &&
    p.y < y + box[4] - EPS &&
    p.z + RADIUS > z + box[2] + EPS &&
    p.z - RADIUS < z + box[5] - EPS
  );
}
export function occupied(world, p, height = BODY) {
  for (let x = Math.floor(p.x - RADIUS); x <= Math.floor(p.x + RADIUS); x++)
    for (let z = Math.floor(p.z - RADIUS); z <= Math.floor(p.z + RADIUS); z++)
      for (let y = Math.floor(p.y - 0.5); y <= Math.floor(p.y + height); y++)
        for (const box of boxes(world.get(x, y, z)))
          if (overlap(p, x, y, z, box, height)) return true;
  return false;
}
export function rayBox(o, d, x, y, z, b, max = 6) {
  let near = 0,
    far = max,
    n = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 3; i++) {
    const a = ["x", "y", "z"][i],
      base = [x, y, z][i],
      lo = base + b[i],
      hi = base + b[i + 3];
    if (Math.abs(d[a]) < 1e-9) {
      if (o[a] < lo || o[a] > hi) return null;
      continue;
    }
    let t1 = (lo - o[a]) / d[a],
      t2 = (hi - o[a]) / d[a],
      sign = -1;
    if (t1 > t2) {
      [t1, t2] = [t2, t1];
      sign = 1;
    }
    if (t1 > near) {
      near = t1;
      n = { x: 0, y: 0, z: 0 };
      n[a] = sign;
    }
    far = Math.min(far, t2);
    if (near > far) return null;
  }
  return near <= max ? { distance: near, normal: n } : null;
}
export function raycast(world, origin, direction, max = 6, water = false) {
  const len = Math.hypot(direction.x, direction.y, direction.z);
  if (!len || ![origin.x, origin.y, origin.z, len].every(Number.isFinite))
    return null;
  const d = {
      x: direction.x / len,
      y: direction.y / len,
      z: direction.z / len,
    },
    cell = {
      x: Math.floor(origin.x),
      y: Math.floor(origin.y),
      z: Math.floor(origin.z),
    },
    delta = {},
    next = {},
    step = {};
  for (const a of ["x", "y", "z"]) {
    step[a] = Math.sign(d[a]);
    delta[a] = d[a] === 0 ? Infinity : Math.abs(1 / d[a]);
    next[a] =
      d[a] === 0
        ? Infinity
        : ((step[a] > 0 ? cell[a] + 1 : cell[a]) - origin[a]) / d[a];
  }
  let distance = 0;
  while (distance <= max) {
    const code = world.get(cell.x, cell.y, cell.z),
      id = bid(code);
    if (id && (water || id !== 35)) {
      let best = null;
      for (const b of boxes(code, true)) {
        const r = rayBox(origin, d, ...[cell.x, cell.y, cell.z], b, max);
        if (r && (!best || r.distance < best.distance)) best = r;
      }
      if (best) return { ...cell, code, id, ...best };
    }
    const a =
      next.x <= next.y && next.x <= next.z ? "x" : next.y <= next.z ? "y" : "z";
    distance = next[a];
    cell[a] += step[a];
    next[a] += delta[a];
  }
  return null;
}
