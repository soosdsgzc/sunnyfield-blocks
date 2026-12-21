import { storySites, secret } from "../world/isles.js";
// The atlas records only sampled columns from chunks actually seen by this player.
// Each 16x16 chunk costs 16 palette characters. No terrain generation on the UI thread.
export const ink = [
  "#91c963",
  "#75b05a",
  "#488e51",
  "#305f43",
  "#ebc56c",
  "#ffe2a3",
  "#54b7cf",
  "#a5ac98",
  "#eef6ed",
  "#ca8656",
  "#af91c7",
  "#61567d",
  "#cc7955",
  "#51d6ad",
  "#a4db6b",
  "#839d86",
];
const safePoint = (p) =>
  p && [p.x, p.z].every((n) => Number.isInteger(n) && Math.abs(n) <= 100000);
const safeName = (n) =>
  typeof n === "string"
    ? n
        .replace(/[\u0000-\u001f]/g, "")
        .trim()
        .slice(0, 16)
    : "";
export function loadAtlas(raw) {
  const a = { version: 1, tiles: new Map(), sites: [], pins: [], goal: null };
  if (!raw || raw.version !== 1) return a;
  a.crumbs = Array.isArray(raw.crumbs)
    ? raw.crumbs
        .slice(-4096)
        .filter(
          (p) =>
            p &&
            [p.x, p.y, p.z].every(
              (n) => Number.isFinite(n) && Math.abs(n) < 100001,
            ),
        )
        .map(({ x, y, z }) => ({ x, y, z }))
    : [];
  if (Array.isArray(raw.tiles))
    for (const entry of raw.tiles.slice(-14000)) {
      if (
        Array.isArray(entry) &&
        typeof entry[0] === "string" &&
        /^[su]-?\d{1,4},-?\d{1,4}$/.test(entry[0]) &&
        typeof entry[1] === "string" &&
        /^[0-9a-f]{16}$/.test(entry[1])
      )
        a.tiles.set(...entry.slice(0, 2));
    }
  for (const [k, limit] of [
    ["sites", 1024],
    ["pins", 64],
  ]) {
    if (Array.isArray(raw[k]))
      for (const p of raw[k].slice(-limit))
        if (safePoint(p) && safeName(p.name))
          a[k].push({
            x: p.x,
            z: p.z,
            y: Number.isInteger(p.y) ? p.y : null,
            name: safeName(p.name),
            icon: ["旗", "家", "矿", "花", "★"].includes(p.icon)
              ? p.icon
              : null,
            type: k === "pins" ? "pin" : String(p.type).slice(0, 12),
            id: String(p.id).slice(0, 60),
          });
  }
  if (
    typeof raw.goal === "string" &&
    (/^tale[012]$/.test(raw.goal) ||
      raw.goal === "home" ||
      [...a.pins, ...a.sites].some((p) => p.id === raw.goal))
  )
    a.goal = raw.goal;
  return a;
}
export const saveAtlas = (a) => ({
  ...a,
  tiles: [...a.tiles],
  crumbs: a.crumbs?.slice() || [],
  sites: a.sites.map((s) => ({ ...s })),
  pins: a.pins.map((s) => ({ ...s })),
});
export function destination(g) {
  const a = g.atlas;
  if (!a?.goal) return null;
  if (g.generation?.coast && /^tale[012]$/.test(a.goal))
    return [...storySites, secret][Number(a.goal[4])];
  return a.goal === "home"
    ? {
        name: "我的家",
        x: Math.floor(g.home.x),
        z: Math.floor(g.home.z),
        y: Math.floor(g.home.y),
      }
    : [...a.pins, ...a.sites].find((v) => v.id === a.goal);
}
const heading = ["北", "西北", "西", "西南", "南", "东南", "东", "东北"];
export function compass(g) {
  const p = g.player.p;
  return (
    heading[((Math.round((g.player.yaw * 4) / Math.PI) % 8) + 8) % 8] +
    "　" +
    [p.x, p.y, p.z].map(Math.floor).join(" · ")
  );
}
function color(id, h) {
  if (id === 35) return 6;
  if ([13, 14, 53, 54, 89].includes(id)) return id === 54 || id === 53 ? 3 : 2;
  if ([5, 21].includes(id)) return h % 5 < 2 ? 4 : 5;
  if (id === 45) return 8;
  if (id === 90) return 3;
  if (id === 1) return h % 6 < 3 ? 0 : 1;
  if ([3, 4, 6, 7, 8].includes(id)) return 7;
  if ([9, 10, 11, 12, 19, 20, 40, 92, 94, 95, 97, 98].includes(id) || id >= 128)
    return 9;
  if (id === 42) return 4;
  return 15;
}
function sample(data, under, y) {
  let s = "";
  for (let z = 2; z < 16; z += 4)
    for (let x = 2; x < 16; x += 4) {
      let h = under
        ? Math.max(1, Math.min(126, Math.floor(y)))
        : Math.min(127, data.length / 256 - 1);
      const at = (h) => data[h * 256 + z * 16 + x] & 255;
      if (under && at(h) && at(h) !== 35) {
        s += "b";
        continue;
      }
      while (h > 0 && (!at(h) || [36, 37, 47, 57].includes(at(h)))) h--;
      s += (under ? (at(h) === 35 ? 6 : 10) : color(at(h), h)).toString(16);
    }
  return s;
}
export function survey(g, force = false) {
  const a = g.atlas,
    w = g.world,
    p = g.player.p;
  if (!a || !w.chunks) return;
  const cx = Math.floor(p.x / 16),
    cz = Math.floor(p.z / 16),
    under = g.biome?.id === "cave",
    r = under ? 1 : 3;
  for (let x = cx - r; x <= cx + r; x++)
    for (let z = cz - r; z <= cz + r; z++) {
      if (Math.hypot(x - cx, z - cz) > r + 0.45) continue;
      const id = x + "," + z,
        key = (under ? "u" : "s") + id;
      if (!force && a.tiles.has(key) && !(x === cx && z === cz)) continue;
      const data = w.chunks.get(id)?.data;
      if (!data) continue;
      a.tiles.set(key, sample(data, under, p.y));
      if (a.tiles.size > 14000) a.tiles.delete(a.tiles.keys().next().value);
    }
  for (const f of w.features.values()) {
    if (!f.name || !safePoint(f) || a.sites.some((q) => q.id === f.id))
      continue;
    if (
      !g.exploration.structures.includes(f.id) &&
      (Math.hypot(p.x - f.x, p.z - f.z) > f.radius ||
        Math.abs(p.y - f.y - 1) > (f.type === "village" ? 9 : 5))
    )
      continue;
    if (a.sites.length < 1024)
      a.sites.push({
        x: f.x,
        y: f.y,
        z: f.z,
        id: f.id,
        name: f.name,
        type: f.type,
      });
  }
}
