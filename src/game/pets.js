import { byKind } from "../data/expedition.js";
import { bid } from "../data/blocks.js";
export const level = (a) => 1 + Math.floor(Math.min(16, a.love || 0) / 4);
export function groom(g, a) {
  if (!a?.tamed || !g.animals.includes(a)) return;
  if (
    Math.hypot(a.x - g.player.p.x, a.y - g.player.p.y, a.z - g.player.p.z) > 6
  )
    return "再走近一些就能摸摸它";
  if (a.patAt > g.elapsed) return "它在开心地摇尾巴，过一会儿再来";
  a.patAt = g.elapsed + 8;
  a.love = Math.min(16, (a.love || 0) + 2);
  g.audio.sound("feed");
  g.visuals.burst(a.x - 0.5, a.y + 0.6, a.z - 0.5, byKind[a.kind].color);
  g.changed();
  return "好开心！亲密度 " + a.love + " / 16";
}
export function ride(g, a) {
  if (
    !a?.tamed ||
    a.kind !== "pony" ||
    !g.animals.includes(a) ||
    g.player.swimming ||
    g.skyRide ||
    g.fight ||
    g.cart ||
    !g.player.grounded ||
    Math.hypot(a.x - g.player.p.x, a.y - g.player.p.y, a.z - g.player.p.z) > 5
  )
    return false;
  g.mount = a;
  g.player.mounted = true;
  g.preRide = g.view;
  g.view = "back";
  a.following = true;
  g.tell("小马出发！按 C 下马");
  g.audio.sound("jump");
  return true;
}
export function dismount(g) {
  if (g.mount && g.view === "back") g.view = g.preRide || "first";
  g.mount = null;
  g.player.mounted = false;
}
export function sniff(g, a) {
  if (
    !a?.tamed ||
    !a.following ||
    Math.hypot(a.x - g.player.p.x, a.y - g.player.p.y, a.z - g.player.p.z) > 10
  )
    return "请带上身旁正在跟随的伙伴";
  const p = g.player.p,
    points = [];
  for (const [key, e] of g.world.generatedEntities) {
    if (e.type !== "chest" || g.world.edits.has(key) || g.entities[key])
      continue;
    const [x, y, z] = key.split(",").map(Number),
      d = Math.hypot(x - p.x, y - p.y, z - p.z);
    if (
      d > 38 + level(a) * 16 ||
      !g.world.loaded(x, z) ||
      ![32, 64].includes(bid(g.world.get(x, y, z)))
    )
      continue;
    points.push({
      x,
      y,
      z,
      d,
      type: "treasure",
      id: "nose-" + key,
      name: (a.nickname || byKind[a.kind].friend) + "的发现",
    });
  }
  const s = points.sort((a, b) => a.d - b.d)[0];
  if (!s) return "附近没有闻到新箱子，去矿道或村庄试试";
  if (!g.atlas.sites.some((v) => v.id === s.id)) {
    if (g.atlas.sites.length >= 1024) return "发现手册已经满了";
    g.atlas.sites.push(s);
  }
  g.atlas.goal = s.id;
  g.town.pin = false;
  g.audio.sound("reward");
  g.changed();
  g.emit("checkpoint");
  return "";
}
