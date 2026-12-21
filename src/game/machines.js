import {
  bid,
  rot,
  isOpen,
  DIRECTIONS,
  boxes,
  BLOCKS,
  addItems,
} from "../data/index.js";
import { cropFor } from "../data/garden.js";
import { overlap, occupied } from "./physics.js";
import { doorAt } from "./doorway.js";

export function initWiring(g) {
  g.wires = new Map();
  g.pulses = new Map();
  g.cart = null;
  g.player.cart = false;
  g.nextCircuit = 0;
  for (const e of g.world.edits.values()) track(g, ...e);
}
export function track(g, x, y, z, c) {
  if (!g.wires) return;
  const k = [x, y, z].join(","),
    id = bid(c);
  if (id >= 146 && id <= 151) g.wires.set(k, [x, y, z]);
  else {
    g.wires.delete(k);
    g.pulses.delete(k);
  }
}
function drive(g, x, y, z, dx, dz) {
  const w = g.world,
    c = w.get(x + dx, y, z + dz),
    a = x + 2 * dx,
    b = z + 2 * dz;
  if (
    ![1, 2, 4, 11, 12, 19, 20, 21, 22, 23, 132, 133, 134, 153].includes(
      bid(c),
    ) ||
    !w.loaded(a, b) ||
    w.get(a, y, b) ||
    w.get(x + dx, y + 1, z + dz) ||
    busy(g, a, y, b) ||
    busy(g, x + dx, y + 1, z + dz)
  )
    return;
  if (g.modify(a, y, b, c)) g.modify(x + dx, y, z + dz, 0);
}
function busy(g, x, y, z) {
  return (
    overlap(g.player.p, x, y, z) ||
    g.occupiedByAdventure(x, y, z, [0, 0, 0, 1, 1, 1]) ||
    g.animals.some(
      (a) =>
        Math.abs(a.x - x - 0.5) < 1 &&
        Math.abs(a.z - z - 0.5) < 1 &&
        Math.abs(a.y - y) < 1.5,
    )
  );
}
function harvest(g, x, y, z) {
  const w = g.world;
  for (const [a, b] of DIRECTIONS) {
    const key = [x + a, y, z + b].join(",");
    if (bid(w.get(x + a, y, z + b)) !== 32 || !w.edits.has(key)) continue;
    const e = g.entities[key] || { type: "chest", slots: Array(27).fill(null) };
    if (!e.slots) continue;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const X = x + i,
          Z = z + j,
          k = [X, y, Z].join(","),
          id = bid(w.get(X, y, Z)),
          crop = cropFor(id);
        if (
          !w.edits.has(k) ||
          g.town.plots[k] ||
          w.get(X, y - 1, Z) !== 40 ||
          !(id === 42 || crop?.first === id - 2)
        )
          continue;
        const slots = structuredClone(e.slots);
        if (
          addItems(slots, crop?.food || 109, crop ? 2 : 1) ||
          addItems(slots, crop?.seed || 108, 1)
        )
          return;
        const first = crop?.first || 41;
        if (!g.modify(X, y, Z, first)) continue;
        e.slots = slots;
        g.entities[key] = e;
        g.entities[k] = {
          type: "growth",
          id: first,
          due: g.elapsed + (crop?.seconds || 70),
        };
        g.visuals.burst(X, y, Z, "#ffe079");
        g.changed();
        return;
      }
  }
}
function setDoor(g, x, y, z, c, on) {
  let id = bid(c);
  if (id === 43) {
    y--;
    c = g.world.get(x, y, z);
    id = bid(c);
  }
  if (isOpen(c) === on) return;
  const group =
    id === 26
      ? [
          [x, y, z, c],
          [x, y + 1, z, g.world.get(x, y + 1, z)],
        ]
      : doorAt(g.world, { x, y, z, code: c, id });
  if (
    !group?.length ||
    (id === 26 && bid(group[1][3]) !== 43) ||
    group.some(([a, b, d]) => busy(g, a, b, d))
  )
    return;
  for (const [a, b, d, code] of group) g.modify(a, b, d, code ^ 1024);
  g.audio.sound("door");
}
// Flood through cable only. Multiple inputs are ORed. Actuators never power neighbours.
export function circuit(g) {
  if (!g.wires.size || g.nextCircuit > g.elapsed) return;
  g.nextCircuit = g.elapsed + 0.15;
  const w = g.world,
    p = g.player.p,
    seen = new Set(),
    queue = [],
    outputs = new Map(),
    gates = new Map();
  for (const [k, pt] of g.wires) {
    const [x, y, z] = pt;
    if (Math.abs(x - p.x) > 48 || Math.abs(z - p.z) > 48 || !w.loaded(x, z))
      continue;
    const c = w.get(...pt),
      id = bid(c);
    if (id === 147 || id === 148) {
      const active =
        id === 147
          ? (g.pulses.get(k) || 0) > g.elapsed
          : Math.abs(p.y - y) < 0.3 &&
            Math.floor(p.x) === x &&
            Math.floor(p.z) === z;
      if (active !== isOpen(c)) g.modify(...pt, c ^ 1024);
    }
    if (id <= 148) queue.push([pt, isOpen(w.get(...pt)), 0]);
    else outputs.set(k, [pt, false]);
  }
  for (let i = 0; i < queue.length; i++) {
    const [[x, y, z], power, d] = queue[i];
    for (const [dx, dz] of DIRECTIONS) {
      const a = x + dx,
        b = z + dz,
        c = w.get(a, y, b),
        id = bid(c),
        k = [a, y, b].join(",");
      if (id === 149 && d < 24) {
        const token = k + power;
        if (seen.has(token)) continue;
        seen.add(token);
        queue.push([[a, y, b], power, d + 1]);
      }
      if (power && outputs.has(k)) outputs.get(k)[1] = true;
      if ([26, 43, 140, 141, 142, 143, 144].includes(id)) {
        const pair = doorAt(w, { x: a, y, z: b, id, code: c }),
          pos = pair?.[0]?.slice(0, 3) || [a, id === 43 ? y - 1 : y, b],
          key = pos.join(",");
        gates.set(key, [pos, power || gates.get(key)?.[1]]);
      }
    }
  }
  for (const [pos, power] of gates.values())
    setDoor(g, ...pos, w.get(...pos), !!power);
  for (const [pt, on] of outputs.values()) {
    const c = w.get(...pt),
      id = bid(c);
    if (isOpen(c) !== on) {
      g.modify(...pt, c ^ 1024);
      if (id === 150 && on) drive(g, ...pt, ...DIRECTIONS[rot(c)]);
    }
    if (on && id === 151 && g.elapsed >= (g.farmNext || 0)) {
      harvest(g, ...pt);
    }
  }
  if (g.elapsed >= (g.farmNext || 0)) g.farmNext = g.elapsed + 2;
}
export function machineUse(g, h) {
  const { x, y, z, id, code } = h;
  if (id === 50 && g.current()?.id === 152) {
    const p = { x: x + 0.5, y: y + 0.09, z: z + 0.5 };
    if (g.mount || g.fight || g.skyRide || occupied(g.world, p)) {
      g.tell("先给矿车留点空间吧");
      return true;
    }
    g.cart = { x, y, z, back: g.view, heading: null, t: 0 };
    g.player.cart = true;
    g.view = "back";
    g.player.flying = false;
    Object.assign(g.player.p, p);
    g.tell("W 开车 · A D 选岔路 · C 下车");
    g.audio.sound("door");
    return true;
  }
  if (g.current()?.id === 152) {
    g.tell("手握矿车，右键点暖木轨");
    return true;
  }
  if (g.sneaking) return false;
  if (id === 146 || id === 147) {
    if (id === 147) g.pulses.set([x, y, z].join(","), g.elapsed + 2.8);
    g.modify(x, y, z, id === 146 ? code ^ 1024 : code | 1024);
    g.nextCircuit = 0;
    g.audio.sound("door");
    return true;
  }
  return false;
}
function leave(g) {
  if (g.view === "back") g.view = g.cart.back;
  g.cart = null;
  g.player.cart = false;
}
export function driveCart(g, dt, intent) {
  const q = g.cart,
    p = g.player;
  if (!q) return false;
  const rail = (x, z) => bid(g.world.get(x, q.y, z)) === 50;
  if (
    intent.sneak ||
    g.fight ||
    g.skyRide ||
    Math.hypot(p.p.x - q.x, p.p.z - q.z, p.p.y - q.y) > 3 ||
    !rail(q.x, q.z)
  ) {
    leave(g);
    return false;
  }
  p.v.x = p.v.y = p.v.z = 0;
  if (!q.t && !intent.forward) return true;
  if (!q.t) {
    const r = q.heading ?? (Math.round(-p.yaw / (Math.PI / 2)) + 8) % 4;
    const dir = (r + (intent.forward < 0 ? 2 : 0)) % 4;
    const options = intent.side
      ? [dir + Math.sign(intent.side), dir, dir - Math.sign(intent.side)]
      : [dir, dir + 1, dir + 3];
    const a = options
      .map((i) => (i + 4) % 4)
      .find((i) => rail(q.x + DIRECTIONS[i][0], q.z + DIRECTIONS[i][1]));
    if (a == null) return true;
    q.dir = a;
    q.heading = intent.forward < 0 ? (a + 2) % 4 : a;
  }
  const [dx, dz] = DIRECTIONS[q.dir],
    t = Math.min(1, q.t + dt * 7),
    dest = { x: q.x + 0.5 + t * dx, z: q.z + 0.5 + t * dz, y: q.y + 0.09 };
  if (!rail(q.x + dx, q.z + dz) || occupied(g.world, dest)) {
    leave(g);
    return false;
  }
  Object.assign(p.p, dest);
  q.t = t;
  if (t === 1) {
    q.x += dx;
    q.z += dz;
    q.t = 0;
    g.audio.sound("step", 50);
  }
  return true;
}
