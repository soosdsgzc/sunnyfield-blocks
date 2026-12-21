import { doors } from "./doorway.js";
import { DIRECTIONS, HEIGHT } from "../data/index.js";
import {
  addItems,
  removeItems,
  BLOCKS,
  boxes,
  bid,
  rot,
} from "../data/index.js";
import { overlap, occupied } from "./physics.js";
// A step owns only its changed cells and its material delta. Inventory sorting is independent.
export function beginStep(g, cells) {
  const map = new Map();
  for (const [x, y, z, c] of cells) {
    const key = [x, y, z].join(",");
    if (
      g.entities[key] ||
      g.world.generatedEntities?.has(key) ||
      g.town?.plots?.[key]
    )
      return;
    map.set(key, [x, y, z, g.world.get(x, y, z), c]);
  }
  return [...map.values()];
}
export function rememberStep(g, cells, costs) {
  if (!cells?.length || !g.buildLog) return;
  g.buildLog.undo.push({
    cells,
    costs: g.mode === "creative" ? [] : costs,
    mode: g.mode,
  });
  if (g.buildLog.undo.length > 50) g.buildLog.undo.shift();
  g.buildLog.redo = [];
}
export function changeStep(g, redo) {
  const log = g.buildLog,
    from = redo ? log.redo : log.undo,
    to = redo ? log.undo : log.redo,
    step = from.at(-1);
  if (!step) return g.tell(redo ? "没有要重做的步骤" : "还没有建造记录");
  if (step.mode !== g.mode) return g.tell("回到建造时的模式再试试");
  const bag = structuredClone(g.slots);
  for (const { id, n } of step.costs) {
    if (redo ? !removeItems(bag, id, n) : addItems(bag, id, n) > 0)
      return g.tell(redo ? "材料不够，先补齐吧" : "背包满了，先腾点空间");
  }
  for (const [x, y, z, b, a] of step.cells) {
    const code = redo ? a : b;
    if (
      !g.world.loaded(x, z) ||
      g.world.get(x, y, z) !== (redo ? b : a) ||
      g.entities[[x, y, z]] ||
      g.town?.plots?.[[x, y, z]] ||
      g.town?.plots?.[[x, y + 1, z]]
    )
      return g.tell("那里有变化，请检查方块或箱子");
    if (
      code &&
      boxes(code).some(
        (box) =>
          overlap(g.player.p, x, y, z, box) ||
          g.occupiedByAdventure(x, y, z, box) ||
          g.animals.some(
            (a) =>
              Math.abs(x + 0.5 - a.x) < 0.85 &&
              Math.abs(z + 0.5 - a.z) < 0.85 &&
              Math.abs(y - a.y) < 1.35,
          ),
      )
    )
      return g.tell("请先让开一点");
  }
  const notify = g.world.onEdit;
  try {
    g.world.onEdit = null;
    for (const [x, y, z, b, a] of step.cells) g.modify(x, y, z, redo ? a : b);
  } finally {
    g.world.onEdit = notify;
  }
  g.slots.splice(0, g.slots.length, ...bag);
  to.push(from.pop());
  g.changed();
  g.emit("checkpoint");
  g.audio.sound("place");
  g.tell(redo ? "重做了上一步" : "已撤销 · 材料已还原");
}
export function furnitureUse(g, h) {
  if (g.sneaking) return false;
  const { x, y, z, id } = h;
  if ([139, 161].includes(id)) {
    const next = (id === 139 ? 161 : 139) | (rot(h.code) << 8);
    const step = beginStep(g, [[x, y, z, next]]);
    if (g.modify(x, y, z, next)) rememberStep(g, step, []);
    g.audio.sound("ui");
    g.tell(id === 139 ? "关灯啦" : "亮起来啦");
    return true;
  }
  if ([136, 137].includes(id)) {
    const p = g.player,
      seat = { x: x + 0.5, y: y + 0.545, z: z + 0.615 };
    if (rot(h.code) === 1) {
      seat.x -= 0.115;
      seat.z -= 0.115;
    }
    if (rot(h.code) === 2) seat.z -= 0.23;
    if (rot(h.code) === 3) {
      seat.x += 0.115;
      seat.z -= 0.115;
    }
    if (occupied(g.world, seat) || p.swimming || g.mount || p.cart) {
      g.tell("这里空间太小啦");
      return true;
    }
    p.reset(seat);
    p.seated = { x, y, z, id };
    p.flying = false;
    p.grounded = true;
    p.yaw = Math.PI - (rot(h.code) * Math.PI) / 2;
    p.pitch = -0.1;
    g.tell("坐好啦 · 走动就能起身");
    return true;
  }
  return false;
}
export function rotateFurniture(g) {
  const h = g.hit();
  if (
    !h ||
    ![128, 129, 135, 136, 137, 138, 139, 140, 145, 158, 159, 160, 161].includes(
      h.id,
    )
  )
    return g.tell("对准家具按 T 旋转");
  const { x, y, z, code } = h,
    next = (code & ~768) | (((rot(code) + 1) % 4) << 8);
  if (
    boxes(next).some(
      (b) =>
        overlap(g.player.p, x, y, z, b) || g.occupiedByAdventure(x, y, z, b),
    )
  )
    return g.tell("让开一点再转吧");
  const log = beginStep(g, [[x, y, z, next]]);
  if (g.modify(x, y, z, next)) {
    rememberStep(g, log, []);
    g.audio.sound("place");
    g.tell("转了 90°");
  }
}
export const copyable = (id) =>
  !!BLOCKS[id] &&
  !BLOCKS[id].hidden &&
  !BLOCKS[id].use &&
  ![8, 26, 33, 35, 40, 141].includes(id) &&
  BLOCKS[id].shape !== "plant";
export function loadDrawings(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 24)
    .filter(
      (d) =>
        typeof d?.title === "string" &&
        d.title.length <= 16 &&
        [d.width, d.depth].every(
          (n) => Number.isInteger(n) && n > 0 && n <= 10,
        ) &&
        Array.isArray(d.parts) &&
        d.parts.length > 0 &&
        d.parts.length <= 400 &&
        d.parts.every(
          (a) =>
            Array.isArray(a) &&
            a.length === 4 &&
            a.every(Number.isInteger) &&
            Math.abs(a[0]) <= 9 &&
            Math.abs(a[2]) <= 9 &&
            a[1] >= 0 &&
            a[1] < 10 &&
            a[3] > 0 &&
            a[3] < 1024 &&
            drawable(bid(a[3])),
        ) &&
        wholeDrawing(d.parts),
    )
    .map(({ title, width, depth, parts }) => ({ title, width, depth, parts }));
}

// Keep optional history separate from the terrain version. Never apply a
// saved operation until the current cells, mode, and inventory are rechecked.
export function loadSteps(raw) {
  const empty = { undo: [], redo: [] };
  if (
    raw?.version !== 1 ||
    !Array.isArray(raw.undo) ||
    !Array.isArray(raw.redo) ||
    raw.undo.length + raw.redo.length > 50
  )
    return empty;
  const validCode = (c) => c === 0 || (c > 0 && c <= 2047 && !!BLOCKS[bid(c)]);
  function validStep(s) {
    if (
      !["creative", "peaceful", "survival"].includes(s?.mode) ||
      !Array.isArray(s.cells) ||
      !s.cells.length ||
      s.cells.length > 400 ||
      !Array.isArray(s.costs) ||
      s.costs.length > s.cells.length
    )
      return false;
    const seen = new Set(),
      materials = new Map();
    for (const cell of s.cells) {
      if (
        !Array.isArray(cell) ||
        cell.length !== 5 ||
        !cell.every(Number.isInteger)
      )
        return false;
      const [x, y, z, b, a] = cell,
        key = [x, y, z].join();
      if (
        Math.abs(x) > 100000 ||
        Math.abs(z) > 100000 ||
        y <= 0 ||
        y >= HEIGHT ||
        !validCode(b) ||
        !a ||
        !validCode(a) ||
        seen.has(key)
      )
        return false;
      seen.add(key);
      const id = bid(a);
      if (b && bid(b) !== 35 && BLOCKS[bid(b)].shape !== "plant") {
        // A turn or a lamp toggle changes no materials.
        if (
          s.cells.length !== 1 ||
          !(
            bid(b) === id ||
            ([139, 161].includes(id) && [139, 161].includes(bid(b)))
          )
        )
          return false;
      } else if (s.mode !== "creative" && (!BLOCKS[id].hidden || id === 40)) {
        const cost = id === 40 ? 2 : id;
        materials.set(cost, (materials.get(cost) || 0) + 1);
      }
    }
    for (const c of s.costs) {
      if (
        !Number.isInteger(c?.id) ||
        !Number.isInteger(c.n) ||
        materials.get(c.id) !== c.n
      )
        return false;
      materials.delete(c.id);
    }
    return !materials.size;
  }
  if (![...raw.undo, ...raw.redo].every(validStep)) return empty;
  const clean = (steps) =>
    steps.map(({ cells, costs, mode }) => ({
      cells: cells.map((c) => c.slice()),
      costs: costs.map(({ id, n }) => ({ id, n })),
      mode,
    }));
  return { undo: clean(raw.undo), redo: clean(raw.redo) };
}

// Store closed doors and unoccupied beds. A crop or container has independent
// state; copying only its block code would silently discard that state.
export const drawable = (id) =>
  copyable(id) || [26, 43, 33, 44, 141, 142, 143, 144, 30].includes(id);
export function wholeDrawing(parts) {
  const keys = new Set(parts.map((p) => p.slice(0, 3).join()));
  if (keys.size !== parts.length) return false;
  const extras = new Map();
  for (const [x, y, z, code] of parts) {
    const id = bid(code),
      r = rot(code);
    if (id === 26) extras.set([x, y + 1, z].join(), 43 | (r << 8));
    if (id === 33) {
      const [dx, dz] = DIRECTIONS[r];
      extras.set([x + dx, y, z + dz].join(), 44 | (r << 8));
    }
    if (id === 141)
      for (const [a, b, c, v] of doors(x, y, z, r).slice(1))
        extras.set([a, b, c].join(), v);
  }
  for (const [x, y, z, v] of parts)
    if ([43, 44, 142, 143, 144].includes(bid(v))) {
      const k = [x, y, z].join();
      if (extras.get(k) !== v) return false;
      extras.delete(k);
    }
  return !extras.size;
}
