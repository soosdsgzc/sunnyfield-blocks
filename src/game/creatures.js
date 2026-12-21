import { on, homeAura } from "./campaign.js";
import { regionAt, ORIGIN } from "../world/regions.js";
import { HEIGHT } from "../data/constants.js";
import { nearSky } from "../world/sky-secret.js";
import { BLOCKS, bid, boxes, hash } from "../data/index.js";
import { raycast } from "./physics.js";
import { groundHeight } from "../world/terrain.js";
export const CREATURES = {
  puff: {
    name: "棉团兽",
    category: "友善生物",
    friendly: true,
    height: 0.92,
    radius: 0.39,
    hp: 10,
    speed: 0.85,
    color: "#8bd7ce",
    food: "苹果或面包",
  },
  sprout: {
    name: "豆芽精",
    category: "友善人形",
    friendly: true,
    height: 1.28,
    radius: 0.28,
    hp: 12,
    speed: 1,
    color: "#83bd55",
    food: "麦种或小麦",
  },
  jelly: {
    name: "冻冻糖",
    category: "星夜来客",
    height: 1.05,
    radius: 0.4,
    hp: 13,
    speed: 1.9,
    color: "#8ec0ff",
    damage: 3,
    windup: 0.82,
    recovery: 1.2,
  },
  tuft: {
    name: "紫绒球",
    category: "星夜来客",
    height: 1.05,
    radius: 0.4,
    hp: 15,
    speed: 2.2,
    color: "#c693ed",
    damage: 3,
    windup: 0.72,
    recovery: 1.3,
  },
  bramble: {
    name: "刺球怪",
    category: "主动攻击",
    friendly: false,
    height: 1.05,
    radius: 0.4,
    hp: 12,
    speed: 2.1,
    color: "#edb26f",
    damage: 3,
    windup: 0.68,
    recovery: 1.15,
  },
  guardian: {
    name: "巡林木偶",
    category: "人形怪物",
    friendly: false,
    height: 1.85,
    radius: 0.34,
    hp: 18,
    speed: 1.65,
    color: "#b48a5c",
    damage: 4,
    windup: 0.85,
    recovery: 1.35,
  },
};
export function bodyClear(world, x, y, z, radius = 0.34, height = 1.85) {
  for (let X = Math.floor(x - radius); X <= Math.floor(x + radius); X++)
    for (let Z = Math.floor(z - radius); Z <= Math.floor(z + radius); Z++)
      for (let Y = Math.floor(y); Y <= Math.floor(y + height - 0.001); Y++)
        for (const b of boxes(world.get(X, Y, Z)))
          if (
            x + radius > X + b[0] + 0.00001 &&
            x - radius < X + b[3] - 0.00001 &&
            z + radius > Z + b[2] + 0.00001 &&
            z - radius < Z + b[5] - 0.00001 &&
            y < Y + b[4] - 0.00001 &&
            y + height > Y + b[1] + 0.00001
          )
            return false;
  return true;
}
export function supportY(world, x, z, near, height = 1.85, radius = 0.34) {
  if (!world.loaded(Math.floor(x), Math.floor(z))) return null;
  const X = Math.floor(x),
    Z = Math.floor(z);
  for (
    let y = Math.min(HEIGHT - 2, Math.floor(near + 1));
    y >= Math.max(0, Math.floor(near - 2));
    y--
  ) {
    const code = world.get(X, y, Z);
    for (const b of boxes(code)) {
      const top = y + b[4];
      if (
        top > near + 1.01 ||
        top < near - 1.51 ||
        b[3] - b[0] < 0.5 ||
        b[5] - b[2] < 0.5
      )
        continue;
      if (bid(world.get(X, Math.floor(top + 0.1), Z)) === 35) continue;
      if (bodyClear(world, x, top, z, radius, height)) return top;
    }
  }
  return null;
}
export function visibleTo(world, from, to) {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z },
    len = Math.hypot(d.x, d.y, d.z);
  if (len < 0.05) return true;
  const solid = {
    get: (x, y, z) => {
      const c = world.get(x, y, z);
      return BLOCKS[bid(c)]?.solid ? c : 0;
    },
  };
  return !raycast(solid, from, d, len - 0.03);
}
// Bounded 4-neighbour A*: Manhattan distance is admissible for unit-cost moves.
export function findCreaturePath(
  world,
  from,
  to,
  type,
  maxNodes = 180,
  heuristic = true,
) {
  const def = CREATURES[type],
    start = { x: Math.floor(from.x), y: from.y, z: Math.floor(from.z) },
    goal = { x: Math.floor(to.x), z: Math.floor(to.z) },
    key = (n) => `${n.x},${n.y},${n.z}`,
    h = (n) =>
      heuristic ? Math.abs(n.x - goal.x) + Math.abs(n.z - goal.z) : 0;
  const open = [{ ...start, g: 0, f: h(start) }],
    best = new Map([[key(start), 0]]),
    parent = new Map(),
    nodes = new Map([[key(start), start]]);
  let visited = 0;
  while (open.length && visited++ < maxNodes) {
    let chosen = 0;
    for (let i = 1; i < open.length; i++)
      if (open[i].f < open[chosen].f) chosen = i;
    const n = open.splice(chosen, 1)[0],
      nk = key(n);
    if (n.g > best.get(nk)) continue;
    if (n.x === goal.x && n.z === goal.z) {
      const path = [];
      let k = nk;
      while (parent.has(k)) {
        const node = nodes.get(k);
        path.push({ x: node.x + 0.5, y: node.y, z: node.z + 0.5 });
        k = parent.get(k);
      }
      return path.reverse();
    }
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = n.x + dx,
        z = n.z + dz;
      if (Math.abs(x - start.x) > 16 || Math.abs(z - start.z) > 16) continue;
      const y = supportY(world, x + 0.5, z + 0.5, n.y, def.height, def.radius);
      if (y === null) continue;
      const next = { x, y, z },
        k = key(next),
        cost = n.g + 1;
      if (cost >= (best.get(k) ?? Infinity)) continue;
      best.set(k, cost);
      parent.set(k, nk);
      nodes.set(k, next);
      open.push({ ...next, g: cost, f: cost + h(next) });
    }
  }
  return [];
}
export function freshCreatures(saved = []) {
  return (Array.isArray(saved) ? saved : [])
    .filter(
      (m) =>
        m &&
        CREATURES[m.kind] &&
        [m.x, m.y, m.z, m.yaw, m.hp].every(Number.isFinite) &&
        Math.abs(m.x) < 100000 &&
        Math.abs(m.z) < 100000 &&
        m.y >= 0 &&
        m.y < HEIGHT,
    )
    .slice(0, 20)
    .map((m, i) => ({
      ...m,
      uid: String(m.uid || "mob-" + i),
      hp: Math.max(0, Math.min(CREATURES[m.kind].hp, m.hp)),
      state: m.hp <= 0 ? "asleep" : "idle",
      stateTime: 0,
      sensor: 0.1 * (i % 5),
      path: [],
      pathClock: 0,
      seen: false,
      moving: false,
      hitFlash: 0,
      stun: 0,
      respawnAt: Number.isFinite(m.respawnAt) ? m.respawnAt : 0,
      fedUntil: Number.isFinite(m.fedUntil) ? m.fedUntil : 0,
      home:
        m.home &&
        [m.home.x, m.home.y, m.home.z].every(Number.isFinite) &&
        Math.abs(m.home.x) < 100000 &&
        Math.abs(m.home.z) < 100000 &&
        m.home.y >= 0 &&
        m.home.y < HEIGHT
          ? { ...m.home }
          : { x: m.x, y: m.y, z: m.z },
    }));
}
export function savedCreatures(mobs) {
  return mobs.map(
    ({ uid, kind, x, y, z, yaw, hp, home, respawnAt, fedUntil }) => ({
      uid,
      kind,
      x,
      y,
      z,
      yaw,
      hp,
      home: { ...home },
      respawnAt,
      fedUntil,
    }),
  );
}
function transition(g, m, state) {
  if (m.state === state) return;
  m.state = state;
  m.stateTime = 0;
  if (state === "alert" || state === "windup")
    g.audio.sound(state === "alert" ? "alert" : "windup");
}
export function seedCreature(g, kind, x, z) {
  const def = CREATURES[kind],
    near =
      groundHeight(
        Math.floor(x),
        Math.floor(z),
        g.seed,
        g.mapType,
        g.generation?.version || 1,
      ) + 1,
    y = supportY(g.world, x, z, near, def.height, def.radius);
  if (y === null || y < 17 + (g.lift || 0) || y > HEIGHT - 8) return null;
  const m = {
    uid: "mob-" + g.mobSerial++,
    kind,
    x,
    y,
    z,
    yaw: hash(Math.floor(x), Math.floor(z), g.seed) * 6.28,
    hp: def.hp,
    home: { x, y, z },
    state: "idle",
    stateTime: 0,
    sensor: hash(x | 0, z | 0) * 0.2,
    path: [],
    pathClock: 0,
    seen: false,
    moving: false,
    hitFlash: 0,
    stun: 0,
    respawnAt: 0,
    fedUntil: 0,
    wanderAt: g.elapsed + 1,
  };
  g.mobs.push(m);
  return m;
}
export function populateCreatures(g, dt) {
  if (
    g.mode === "peaceful" ||
    (g.generation?.version >= 4 && g.campaign && !on(g))
  ) {
    if (g.mobs.length) g.mobs = [];
    return;
  }
  g.mobSpawnClock -= dt;
  if (g.mobSpawnClock > 0) return;
  g.mobSpawnClock = 1.1;
  const p = g.player.p;
  g.mobs = g.mobs.filter((m) => Math.hypot(m.x - p.x, m.z - p.z) < 100);
  const continent = g.generation?.version >= 3;
  const daylight = g.time >= 0.23 && g.time <= 0.77;
  const meadow = (x, z) => regionAt(x, z, g.seed).biome === "meadow";
  const lights = [];
  if (on(g))
    for (const ch of g.world.chunks.values())
      if (Math.abs(ch.cx * 16 - p.x) < 54 && Math.abs(ch.cz * 16 - p.z) < 54)
        for (const l of ch.lights || []) if (l[3] === 34) lights.push(l);
  const allowed = (x, z) =>
    (!on(g) ||
      (!daylight &&
        !homeAura(g, { x, y: p.y, z }) &&
        !lights.some(([a, b, c]) => Math.hypot(x - a, p.y - b, z - c) < 9))) &&
    g.mode === "survival" &&
    Math.hypot(x - ORIGIN.x, z - ORIGIN.z) >= 24 &&
    (!daylight || !meadow(x, z));
  if (continent)
    g.mobs = g.mobs.filter(
      (m) => m.summoned || CREATURES[m.kind].friendly || allowed(m.x, m.z),
    );
  if (g.mobs.length >= 12) return;
  const hostileCount = g.mobs.filter((m) => !CREATURES[m.kind].friendly).length;
  const first = [
      ["puff", -1, 15],
      ["sprout", -6, -1],
      ["bramble", 19, 18],
      ["bramble", 20, -9],
      ["guardian", -18, 14],
      ["guardian", -23, -12],
    ],
    entry = on(g) ? null : first[g.mobSerial],
    kind = on(g)
      ? ["puff", "bramble", "jelly", "sprout", "guardian", "tuft"][
          g.mobSerial % 6
        ]
      : entry?.[0] ||
        ["puff", "bramble", "guardian", "sprout"][g.mobSerial % 4];
  const visitor = CREATURES[kind].friendly;
  const occupied =
    continent && g.mobs.filter((m) => !CREATURES[m.kind].friendly).length >= 2;
  // Leave two spaces for night visitors, even after a long day in the meadow.
  if (
    (on(g) &&
      ((!visitor && (hostileCount >= 6 || daylight)) ||
        (visitor && g.mobs.length - hostileCount >= 6))) ||
    (continent && visitor && g.mobs.length >= 10)
  ) {
    g.mobSerial++;
    return;
  }
  for (let i = 0; i < 36; i++) {
    const a = hash(g.mobSerial * 47 + i, 81, g.seed) * Math.PI * 2,
      r = entry
        ? Math.floor(i / 8) * 2
        : on(g)
          ? (Math.hypot(p.x - ORIGIN.x, p.z - ORIGIN.z) < 16 ? 25 : 10) +
            hash(i, g.mobSerial, g.seed) * 8
          : 22 + hash(i, g.mobSerial, g.seed) * 16,
      x = (entry ? entry[1] : p.x) + Math.cos(a) * r + 0.5,
      z = (entry ? entry[2] : p.z) + Math.sin(a) * r + 0.5;
    if (
      (continent &&
        !visitor &&
        (!allowed(x, z) || (occupied && meadow(x, z)))) ||
      Math.hypot(x - p.x, z - p.z) < (CREATURES[kind].friendly ? 2.5 : 10) ||
      (!CREATURES[kind].friendly &&
        Math.hypot(x - g.home.x, z - g.home.z) < 12) ||
      g.mobs.some((m) => Math.hypot(x - m.x, z - m.z) < 3)
    )
      continue;
    if (seedCreature(g, kind, x, z)) return;
  }
  // A water-filled candidate must not prevent all other species from appearing.
  g.mobSerial++;
}
function walk(g, m, goal, dt) {
  const def = CREATURES[m.kind],
    dx = goal.x - m.x,
    dz = goal.z - m.z,
    len = Math.hypot(dx, dz);
  m.moving = false;
  if (len < 0.1) return true;
  const speed = def.speed * (m.state === "chase" ? 1 : 0.55),
    step = Math.min(len, speed * dt),
    x = m.x + (dx / len) * step,
    z = m.z + (dz / len) * step,
    y = supportY(g.world, x, z, m.y, def.height, def.radius);
  m.yaw = Math.atan2(-dx, -dz);
  if (
    y !== null &&
    (y <= m.y || bodyClear(g.world, m.x, y, m.z, def.radius, def.height))
  ) {
    m.x = x;
    m.z = z;
    m.y = y;
    m.moving = true;
    return len <= Math.max(0.18, speed * dt);
  }
  return false;
}
export function updateCreatures(g, dt) {
  populateCreatures(g, dt);
  const p = g.player.p,
    safe =
      homeAura(g, p) ||
      (g.generation?.version >= 3 &&
        Math.hypot(p.x - ORIGIN.x, p.z - ORIGIN.z) < 24) ||
      Math.hypot(p.x - g.home.x, p.z - g.home.z) < 9 ||
      g.skyRide ||
      (p.y > (g.sky?.y ?? 54) - 6 && nearSky(p));
  let pathBudget = 2;
  for (const m of g.mobs) {
    const def = CREATURES[m.kind];
    m.hitFlash = Math.max(0, (m.hitFlash || 0) - dt);
    m.stun = Math.max(0, (m.stun || 0) - dt);
    m.stateTime += dt;
    m.moving = false;
    if (!g.world.loaded(Math.floor(m.x), Math.floor(m.z))) continue;
    const distance = Math.hypot(m.x - p.x, m.z - p.z);
    if (m.hp <= 0) {
      if (
        g.elapsed >= m.respawnAt &&
        distance > 26 &&
        g.world.loaded(Math.floor(m.home.x), Math.floor(m.home.z))
      ) {
        const y = supportY(
          g.world,
          m.home.x,
          m.home.z,
          m.home.y,
          def.height,
          def.radius,
        );
        if (y !== null) {
          Object.assign(m, { x: m.home.x, y, z: m.home.z, hp: def.hp });
          transition(g, m, "idle");
        }
      }
      continue;
    }
    if (distance > 45) continue;
    // Adapt to building/mining without teleporting through a ceiling.
    const ground = supportY(g.world, m.x, m.z, m.y, def.height, def.radius);
    if (ground !== null) m.y = ground;
    else if (bodyClear(g.world, m.x, m.y - dt * 4, m.z, def.radius, def.height))
      m.y = Math.max(1, m.y - dt * 4);
    const hostile =
      !def.friendly && g.mode === "survival" && !safe && !g.exhausted;
    m.sensor -= dt;
    m.pathClock -= dt;
    if (m.sensor <= 0) {
      m.sensor = 0.2;
      const eye = { x: m.x, y: m.y + def.height * 0.7, z: m.z };
      m.seen =
        hostile &&
        distance < 13 &&
        Math.abs(m.y - p.y) < 4 &&
        (visibleTo(g.world, eye, { x: p.x, y: p.y + 1, z: p.z }) ||
          visibleTo(g.world, eye, g.player.eye()));
      if (m.seen) {
        m.lastSeen = { x: p.x, y: p.y, z: p.z };
        m.seenAt = g.elapsed;
      }
    }
    if (!hostile && !["idle", "asleep"].includes(m.state)) {
      transition(g, m, "idle");
      m.path = [];
      m.seen = false;
    }
    if (m.stun > 0) continue;
    if (m.state === "alert") {
      if (!hostile || distance > 14) transition(g, m, "idle");
      else if (m.stateTime > 0.45) transition(g, m, "chase");
      continue;
    }
    if (m.state === "windup") {
      if (m.stateTime >= def.windup) {
        const eye = { x: m.x, y: m.y + def.height * 0.65, z: m.z };
        if (
          hostile &&
          distance < 1.9 &&
          Math.abs(m.y - p.y) < 1.6 &&
          visibleTo(g.world, eye, { x: p.x, y: p.y + 1, z: p.z })
        )
          g.receiveCreatureHit(def.damage, m);
        transition(g, m, "recover");
      }
      continue;
    }
    if (m.state === "recover") {
      if (m.stateTime > def.recovery)
        transition(g, m, hostile ? "chase" : "idle");
      continue;
    }
    if (m.state === "chase") {
      if (!hostile || distance > 15 || g.elapsed - (m.seenAt || 0) > 2.5) {
        transition(g, m, "idle");
        m.path = [];
        continue;
      }
      if (m.seen && distance < 1.55 && Math.abs(m.y - p.y) < 1.4) {
        m.yaw = Math.atan2(m.x - p.x, m.z - p.z);
        transition(g, m, "windup");
        continue;
      }
      const goal = m.lastSeen;
      if (goal && m.pathClock <= 0 && pathBudget > 0) {
        m.path = findCreaturePath(g.world, m, goal, m.kind);
        m.pathClock = 0.7 + hash(m.uid.length, g.mobSerial) * 0.25;
        pathBudget--;
      }
      if (m.path?.length) {
        if (walk(g, m, m.path[0], dt)) m.path.shift();
      } else if (m.seen && distance < 2.5) walk(g, m, goal, dt);
      continue;
    }
    if (hostile && m.seen && distance < (on(g) ? 13 : 9)) {
      transition(g, m, "alert");
      continue;
    }
    if (m.fedUntil > g.elapsed) {
      m.yaw = Math.atan2(m.x - p.x, m.z - p.z);
      continue;
    }
    if (g.elapsed >= (m.wanderAt || 0)) {
      m.wanderAt =
        g.elapsed + 3 + hash(m.uid.length, Math.floor(g.elapsed), g.seed) * 3;
      const angle =
        hash(m.uid.length + Math.floor(m.x), Math.floor(g.elapsed), g.seed) *
        6.28;
      m.wander = {
        x: m.home.x + Math.cos(angle) * 2.4,
        z: m.home.z + Math.sin(angle) * 2.4,
      };
    }
    if (m.wander) walk(g, m, m.wander, dt);
  }
}
