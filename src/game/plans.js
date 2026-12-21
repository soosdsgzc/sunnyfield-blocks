import { unlock } from "./album.js";
import { beginStep, rememberStep } from "./construction.js";
import {
  BLOCKS,
  HEIGHT,
  bid,
  rot,
  countItems,
  removeItems,
} from "../data/index.js";
import { overlap } from "./physics.js";
import { doors } from "./doorway.js";

// Local +Z points to the front. The anchor is the middle of the front edge.
function plan(title, width, depth, draw) {
  const parts = [];
  draw((x, y, z, id, r = 0) => parts.push([x, y, z, id | (r << 8)]));
  return { title, width, depth, parts };
}
export const plans = [
  plan("野餐角", 5, 1, (put) => {
    put(0, 0, -1, 135);
    put(-1, 0, -1, 136, 3);
    put(1, 0, -1, 136, 1);
    put(-2, 0, -1, 145);
    put(2, 0, -1, 145);
  }),
  plan("花园围栏", 5, 5, (put) => {
    for (let x = -2; x <= 2; x++)
      for (let z = -4; z <= 0; z++) {
        if (z === 0 || z === -4 || Math.abs(x) === 2)
          put(
            x,
            0,
            z,
            x === 0 && z === 0 ? 140 : 27,
            Math.abs(x) === 2 ? 1 : 0,
          );
      }
    for (const x of [-2, 2]) put(x, 1, 0, 145);
  }),
  plan("晚霞小屋", 6, 5, (put) => {
    for (let x = -2; x <= 3; x++)
      for (let z = -4; z <= 0; z++) {
        if (z === 0 || z === -4 || x === -2 || x === 3)
          for (let y = 0; y < 3; y++) {
            if (z === 0 && (x === 0 || x === 1) && y < 2) continue;
            const corner = (x === -2 || x === 3) && (z === 0 || z === -4);
            const pane = (x === -1 || x === 2 || z === -2) && y === 1;
            put(x, y, z, corner ? 11 : pane ? 131 : 132);
          }
        const h = Math.min(x + 2, 3 - x);
        if (z === 0 || z === -4)
          for (let i = 0; i < h; i++) put(x, 3 + i, z, 11);
        put(x, 3 + h, z, 128, x < 1 ? 1 : 3);
      }
    for (const part of doors(0, 0, 0, 0)) put(...part);
    put(-1, 0, -3, 138);
    put(0, 0, -3, 137);
    put(1, 0, -3, 139);
    put(2, 0, -3, 138);
  }),
];
function turn(x, z, r) {
  while (r-- > 0) [x, z] = [-z, x];
  return [x, z];
}
export function placePlan(plan, { x, y, z, r }) {
  return plan.parts.map(([a, b, c, code]) => {
    const [dx, dz] = turn(a, c, r);
    return [x + dx, y + b, z + dz, bid(code) | (((rot(code) + r) % 4) << 8)];
  });
}
export function inspectPlan(g, plan, target) {
  const cells = placePlan(plan, target),
    need = new Map(),
    blocked = new Set(),
    w = g.world;
  let reason = "";
  for (const [x, y, z, c] of cells) {
    const b = BLOCKS[bid(c)];
    if (b.id === 40) need.set(2, (need.get(2) || 0) + 1);
    else if (!b.hidden) need.set(b.id, (need.get(b.id) || 0) + 1);
  }
  // Check the entire interior, including empty space, so no one is walled in.
  const minX = Math.min(...cells.map((p) => p[0])),
    maxX = Math.max(...cells.map((p) => p[0])),
    minZ = Math.min(...cells.map((p) => p[2])),
    maxZ = Math.max(...cells.map((p) => p[2]));
  for (let x = minX; x <= maxX; x++)
    for (let z = minZ; z <= maxZ; z++) {
      const y = target.y,
        ground = BLOCKS[bid(w.get(x, y - 1, z))];
      let why = "";
      if (!w.loaded(x, z) || y < 1 || cells.some((c) => c[1] >= HEIGHT))
        why = "请靠近一片空地";
      else if (
        (!ground?.solid && !plan.bridge) ||
        ground?.shape ||
        ground?.use ||
        [40, 33, 32, 31, 30].includes(ground?.id)
      )
        why = "这里不平，换一片平地吧";
      const h = Math.max(
        2,
        ...cells
          .filter((v) => v[0] === x && v[2] === z)
          .map((v) => v[1] - y + 1),
      );
      for (let j = y; !why && j < y + h; j++) {
        if (w.get(x, j, z) || g.entities[x + "," + j + "," + z])
          why = "这里有东西，换个位置吧";
        else if (
          overlap(g.player.p, x, j, z) ||
          g.occupiedByAdventure(x, j, z, [0, 0, 0, 1, 1, 1]) ||
          g.animals.some(
            (a) =>
              Math.abs(a.x - x - 0.5) < 0.94 &&
              Math.abs(a.z - z - 0.5) < 0.94 &&
              Math.abs(a.y - j) < 1.6,
          )
        )
          why = "留点空地，别把伙伴围住哦";
      }
      if (why) {
        reason ||= why;
        blocked.add(x + "," + z);
      }
    }
  const costs = [...need].map(([id, n]) => ({
    id,
    n,
    short: g.mode === "creative" ? 0 : Math.max(0, n - countItems(g.slots, id)),
  }));
  if (costs.some((v) => v.short)) reason ||= "再备齐红色的材料吧";
  return { cells, costs, reason, blocked };
}
export function construct(g, plan, target) {
  const result = inspectPlan(g, plan, target);
  if (result.reason) return false;
  const step = beginStep(g, result.cells);
  const bag = structuredClone(g.slots);
  if (
    g.mode !== "creative" &&
    !result.costs.every((v) => removeItems(bag, v.id, v.n))
  )
    return false;
  // Synchronous edits, deferred previews. Worker queue is already a Set per chunk.
  const w = g.world,
    notify = w.onEdit;
  w.onEdit = null;
  try {
    for (const c of result.cells) g.modify(...c);
    g.slots.splice(0, g.slots.length, ...bag);
  } finally {
    w.onEdit = notify;
  }
  rememberStep(g, step, result.costs);
  if (g.stats) g.stats.placed += result.cells.length;
  if (plan === plans[2]) unlock(g, 5);
  g.audio.sound("reward");
  g.changed();
  g.emit("checkpoint");
  g.tell(plan.title + " 建好啦！");
  return true;
}
plans.push(
  plan("风铃瞭望塔", 3, 3, (put) => {
    for (let x = -1; x <= 1; x++)
      for (let z = -2; z <= 0; z++) {
        if (x && z !== -1) for (let y = 0; y < 4; y++) put(x, y, z, 9);
        put(x, 4, z, 11);
        if (x || z === -2) put(x, 5, z, 27);
      }
    put(0, 5, -1, 145);
    for (let i = 0; i < 4; i++) put(0, i, 1 - i, 128);
  }),
  plan("溪上小桥", 3, 7, (put) => {
    for (let z = 0; z > -7; z--)
      for (let x = -1; x <= 1; x++) {
        put(x, 0, z, 11);
        if (x) put(x, 1, z, 27, 1);
      }
  }),
  plan("方格农田", 5, 5, (put) => {
    for (let z = 0; z > -5; z--)
      for (let x = -2; x <= 2; x++)
        put(x, 0, z, Math.abs(x) === 2 || z === 0 || z === -4 ? 11 : 40);
    put(-2, 1, -4, 145);
    put(2, 1, -4, 145);
  }),
);
plans[4].bridge = true;
