import { regionAt, ORIGIN } from "../world/regions.js";
import { occupied } from "./physics.js";
import { distance, nudge, trials } from "./campaign.js";

// The boundary follows the same blended fields as the terrain. No voxels in
// an existing world are replaced. A return trip always clears the push.
export function borders(g, dt) {
  const p = g.player.p,
    c = g.campaign;
  const last = g.lastBarrier;
  if (last && distance(last, p) < 0.045 && g.barrier == null) return;
  const { weights, distance: r } = regionAt(p.x, p.z, g.seed);
  const u = { x: (p.x - ORIGIN.x) / (r || 1), z: (p.z - ORIGIN.z) / (r || 1) };
  const id =
    p.y < 15
      ? 4
      : weights.findIndex(
          (w, i) => i < 3 && w > 0.17 && w < 0.56 && weights[i + 1] > 0.44,
        );
  g.lastBarrier = { ...p, r };
  if (!last || id < 0 || c.wins[id] || g.fight || distance(p, last) > 4) {
    g.barrier = null;
    return;
  }
  const inward = id === 4 ? p.y > last.y + 0.001 : r < last.r - 0.002;
  if (inward) {
    g.barrier = null;
    g.push = null;
    return;
  }
  if (!g.barrier || id !== g.barrier.id) {
    const name = { 0: "流沙", 1: "藤墙", 2: "冰坡", 4: "深渊裂缝" }[id];
    const face =
      id === 4 ? { x: -Math.sin(g.player.yaw), z: -Math.cos(g.player.yaw) } : u;
    g.barrier = {
      id,
      name,
      x: p.x + face.x * 3,
      y: p.y,
      z: p.z + face.z * 3,
      yaw: Math.atan2(face.x, face.z),
      age: 0,
    };
    if (g.elapsed > (g.borderHint || 0)) {
      g.tell(name + "守卫 · 带上" + trials[id].reward + "会更轻松！");
      g.borderHint = g.elapsed + 4;
    }
  }
  const b = g.barrier;
  b.age += dt;
  if (b.age > 0.95) {
    if (id === 4) {
      if (p.y < last.y - 0.002) {
        g.player.v.y = 9;
        g.fallPeak = p.y + 1;
      }
    } else if (r > last.r + 0.002) {
      nudge(g, { x: p.x + u.x, z: p.z + u.z }, 12);
      g.receiveCreatureHit(8, b);
    }
    b.age = 0;
  }
  if (distance(p, b) > 6) g.barrier = null;
}
export function safeLanding(g) {
  if (!g.checkLanding) return;
  g.checkLanding = false;
  const p = g.player.p;
  if (!occupied(g.world, p)) return;
  for (let dy = 0; dy < 128 - p.y - 2; dy++)
    for (const [dx, dz] of [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const at = { x: p.x + dx, y: p.y + dy, z: p.z + dz };
      if (
        !occupied(g.world, at) &&
        occupied(g.world, { ...at, y: at.y - 0.15 })
      ) {
        Object.assign(p, at);
        g.fallPeak = p.y;
        return;
      }
    }
}
