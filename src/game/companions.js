import { newFriends } from "../data/expedition.js";
import { byKind, byRegion } from "../data/expedition.js";
import { BLOCKS, bid } from "../data/blocks.js";

// Search at the player's actual level. A cave companion must never jump to the surface.
function step(world, x, y, z) {
  const X = Math.floor(x),
    Z = Math.floor(z);
  if (!world.loaded(X, Z)) return null;
  const cell = (h) => bid(world.get(X, h, Z));
  for (const offset of [0, 1, -1]) {
    const h = Math.floor(y) + offset,
      ground = BLOCKS[cell(h - 1)];
    if (
      ground?.solid &&
      !ground.cutout &&
      !ground.shape &&
      !BLOCKS[cell(h)]?.solid &&
      !BLOCKS[cell(h + 1)]?.solid &&
      cell(h) !== 35
    )
      return { x, y: h, z };
  }
  return null;
}
function landing(g, index, far) {
  const p = g.player.p;
  for (let n = 0; n < 28; n++) {
    const a = g.player.yaw + index * 2.41 + n * 1.79;
    const radius = (far ? 5 : 2.5) + (n % 3);
    const place = step(
      g.world,
      Math.floor(p.x - radius * Math.sin(a)) + 0.5,
      p.y,
      Math.floor(p.z - radius * Math.cos(a)) + 0.5,
    );
    if (
      place &&
      !g.animals.some((b) => Math.hypot(b.x - place.x, b.z - place.z) < 1)
    )
      return place;
  }
}
export function meetFriends(g) {
  for (const d of [
    byRegion[g.biome?.id],
    ...newFriends.filter((v) => v.region === g.biome?.id),
  ])
    introduce(g, d);
}
function introduce(g, d) {
  const p = g.player.p;
  if (!d || !g.player.grounded || g.skyRide || g.skyProtection) return;
  let a = g.animals.find((a) => a.kind === d.kind);
  if (a && (a.tamed || Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) < 35))
    return;
  // A biome label may be up to 750 ms behind a fast move. Recheck only on spawn.
  if (g.world.describe(p.x, p.y, p.z).id !== d.region) return;
  const spot = landing(g, d.index >= 5 ? 2 : 0, true);
  if (!spot) return;
  if (!a) {
    a = {
      kind: d.kind,
      id: 20 + d.index,
      phase: d.index * 2,
      yaw: 0,
      bonds: 0,
      tamed: false,
      following: false,
    };
    g.animals.push(a);
  }
  Object.assign(a, spot);
}
export function walkFriend(g, a, dt) {
  const p = g.player.p,
    dist = Math.hypot(a.x - p.x, a.z - p.z);
  const follow = a.tamed && a.following;
  const ai = g.life?.act.get(a);
  if (!a.tamed && ai?.next) {
    const yaw = Math.atan2(a.x - ai.next.x, a.z - ai.next.z);
    const q = step(
      g.world,
      a.x - Math.sin(yaw) * dt * 1.6,
      a.y,
      a.z - Math.cos(yaw) * dt * 1.6,
    );
    if (q) Object.assign(a, q, { moving: true, yaw });
    return;
  }
  if (a.flee > g.elapsed) {
    const yaw = Math.atan2(p.x - a.x, p.z - a.z),
      q = step(
        g.world,
        a.x - Math.sin(yaw) * dt * 3,
        a.y,
        a.z - Math.cos(yaw) * dt * 3,
      );
    if (q) Object.assign(a, q, { yaw, moving: true });
    return;
  }
  if (a === g.mount) {
    Object.assign(a, p, {
      yaw: g.player.yaw,
      moving: Math.hypot(g.player.v.x, g.player.v.z) > 0.4,
    });
    return;
  }
  if (
    a.tamed &&
    a.following &&
    dist < 6 &&
    (a.love || 0) < 16 &&
    Math.hypot(g.player.v.x, g.player.v.z) > 1
  ) {
    a.walkTime = (a.walkTime || 0) + dt;
    if (a.walkTime >= 20) {
      a.love = (a.love || 0) + 1;
      a.walkTime = 0;
      g.changed();
    }
  }
  a.moving = false;
  if (
    follow &&
    (dist > 13 || Math.abs(a.y - p.y) > 3) &&
    g.player.grounded &&
    !g.skyRide
  ) {
    const target = landing(g, a.id, false);
    if (target) Object.assign(a, target);
    return;
  }
  if (dist > 24 || !g.world.loaded(a.x, a.z)) return;
  const food = [108, 109, 110, 111].includes(g.current()?.id);
  if (dist > 0.2) a.yaw = Math.atan2(a.x - p.x, a.z - p.z);
  if (
    dist < (follow ? 2.6 : 1.9) ||
    !(follow || (!a.tamed && food && dist < 10))
  )
    return;
  const waypoint = g.life?.act.get(a)?.next;
  if (
    waypoint &&
    dist > 3 &&
    Math.hypot(waypoint.x - a.x, waypoint.z - a.z) > 0.5
  )
    a.yaw = Math.atan2(a.x - waypoint.x, a.z - waypoint.z);
  const stride = Math.min(dist - 1.6, dt * (follow ? 4.8 : 1.8));
  for (const da of [0, 0.69, -0.69]) {
    const yaw = a.yaw + da;
    const next = step(
      g.world,
      a.x - Math.sin(yaw) * stride,
      a.y,
      a.z - Math.cos(yaw) * stride,
    );
    if (next) {
      Object.assign(a, next, { moving: true, yaw });
      return;
    }
  }
}
export function befriend(g, a) {
  const d = byKind[a.kind];
  if (a.tamed) {
    if (
      [108, 109, 110, 111].includes(g.current()?.id) &&
      !(a.restUntil > g.elapsed) &&
      (a.love || 0) < 16
    ) {
      g.consume();
      a.love = Math.min(16, (a.love || 0) + 2);
      g.tell("伙伴吃饱啦 · 亲密度 +2");
      g.audio.sound("feed");
      g.changed();
      return;
    }
    a.following = !a.following;
    g.tell(d.friend + (a.following ? "跟你出发！" : "在这里等你。"));
  } else {
    if (![108, 109, 110, 111].includes(g.current()?.id)) {
      g.tell("拿麦种、小麦、苹果或面包，给" + d.friend + "喂两次吧");
      return;
    }
    g.consume();
    g.stats.fed++;
    g.record("feed");
    a.bonds = (a.bonds || 0) + 1;
    a.tamed = a.following = a.bonds >= 2;
    if (a.tamed) a.love = 0;
    g.tell(
      d.friend +
        (a.tamed
          ? "戴上了小围巾，愿意跟你回家！"
          : "喜欢你！再喂一次就成伙伴啦"),
    );
  }
  g.visuals.burst(a.x - 0.5, a.y + 0.45, a.z - 0.5, d.color, 9);
  g.audio.sound("feed");
  g.changed();
}

export function starter(g) {
  const d = Object.values(byKind).find(
    (d) => d.index === g.appearance.partner - 1,
  );
  if (!d) return;
  const spot = landing(g, 1, false);
  if (!spot) return;
  let a = g.animals.find((a) => a.kind === d.kind);
  if (!a) {
    a = { id: 20 + d.index, kind: d.kind, yaw: 0, phase: 1 };
    g.animals.push(a);
  }
  Object.assign(a, spot, { bonds: 2, tamed: true, following: true });
}
