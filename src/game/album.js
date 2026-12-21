import { BLOCKS, bid, stack } from "../data/index.js";
import { byKind } from "../data/expedition.js";
export const stops = ["点亮风铃", "推糖果箱", "拼好星图", "星糖宝箱"];
export const badges = [
  ["星灯学徒", "点亮风铃"],
  ["搬运能手", "送箱子到星星上"],
  ["拼图达人", "对齐三块碎片"],
  ["星糖寻宝家", "挖出星糖宝箱"],
  ["晚安晴野", "睡一晚或迎接黎明"],
  ["小小建筑师", "建好晚霞小屋"],
  ["五境漫游", "走过五个分区"],
  ["好搭档", "伙伴升到 5 级"],
  ["星碑新星", "赢得首次星碑挑战"],
  ["收藏之星", "集齐四页收藏"],
];
const plants = [
  13, 14, 36, 37, 38, 39, 41, 42, 46, 47, 48, 49, 52, 53, 54, 57, 68, 69, 70,
  71, 72, 73, 74, 75, 76,
];
export const pages = [
  [
    "方块",
    BLOCKS.filter(
      (b) =>
        b &&
        !b.hidden &&
        Number.isFinite(b.hardness) &&
        !plants.includes(b.id) &&
        b.id !== 35,
    ).map((b) => [b.id, b.name]),
  ],
  [
    "植物",
    plants
      .filter(
        (id) =>
          BLOCKS[id] &&
          (!BLOCKS[id].hidden || id === 42 || [70, 73, 76].includes(id)),
      )
      .map((id) => [id, BLOCKS[id].name]),
  ],
  [
    "动物",
    [
      ...Object.values(byKind).map((a) => [a.kind, a.friend]),
      ["sheep", "奶绒羊"],
      ["duck", "金绒鸭"],
    ],
  ],
  [
    "宝藏",
    ["风铃图角", "糖果图角", "星光图角", "星糖礼盒"].map((s, i) => [
      "gem" + i,
      s,
    ]),
  ],
];
export function loadAlbum(raw = {}) {
  raw = raw || {};
  const flags = (list, n) =>
    Array.from({ length: n }, (_, i) => list?.[i] === true);
  const seen = Array.isArray(raw.seen)
    ? raw.seen.filter((x) => pages.some(([, l]) => l.some(([id]) => id === x)))
    : [];
  return {
    seen: [...new Set(seen)],
    wins: flags(raw.wins, 4),
    earned: flags(raw.earned, badges.length),
    locations: Array.from({ length: 4 }, (_, i) => {
      const p = raw.locations?.[i];
      return p &&
        [p.x, p.y, p.z].every(Number.isInteger) &&
        Math.max(Math.abs(p.x), Math.abs(p.z)) < 100000 &&
        p.y > 1 &&
        p.y < 127
        ? { x: p.x, y: p.y, z: p.z }
        : null;
    }),
  };
}
export function unlock(g, i) {
  const a = g.album;
  if (!a || a.earned[i]) return;
  a.earned[i] = true;
  g.cheers.push(i);
  g.changed();
}
export function collect(g, id) {
  if (
    g.album &&
    !g.album.seen.includes(id) &&
    pages.some(([, p]) => p.some(([k]) => k === id))
  )
    g.album.seen.push(id);
}
export function solve(g, i) {
  if (g.album.wins[i]) return;
  g.album.wins[i] = true;
  unlock(g, i);
  collect(g, "gem" + i);
  if (g.atlas.goal === "riddle" + i) g.atlas.goal = null;
  if (i < 3 && g.album.wins.slice(0, 3).every(Boolean)) albumTick(g);
  g.audio.sound("reward");
  g.emit("checkpoint");
}
function findLocation(g, i) {
  const [cx, cz] = [
    [-16, -6],
    [23, 10],
    [-5, 28],
    [14, -12],
  ][i];
  if (!g.world.loaded(cx, cz)) return;
  for (let r = 0; r < 12; r++)
    for (let dx = -r; dx <= r; dx++)
      for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const x = cx + dx,
          z = cz + dz;
        if (!g.world.loaded(x, z)) continue;
        const y = g.world.top(x, z);
        if (
          y < 3 ||
          y > 120 ||
          ![1, 2, 5, 7, 90].includes(bid(g.world.get(x, y - 1, z))) ||
          g.world.get(x, y, z) ||
          g.world.get(x, y + 1, z)
        )
          continue;
        if (g.world.edits.has([x, y - 1, z].join())) continue;
        return { x, y, z };
      }
}
export function albumTick(g) {
  const a = g.album,
    p = g.player.p;
  if (!a) return;
  for (let i = 0; i < 4; i++) {
    const old = a.locations[i];
    if (
      old &&
      !a.wins[i] &&
      g.world.loaded(old.x, old.z) &&
      (!g.world.get(old.x, old.y - 1, old.z) ||
        g.world.get(old.x, old.y, old.z))
    ) {
      const fresh = findLocation(g, i);
      if (fresh) {
        a.locations[i] = fresh;
        const site = g.atlas.sites.find((q) => q.id === "riddle" + i);
        if (site) Object.assign(site, fresh);
      }
    }
    const q = (a.locations[i] ??= findLocation(g, i));
    if (!q || (i === 3 && !a.wins.slice(0, 3).every(Boolean))) continue;
    const id = "riddle" + i;
    if (!g.atlas.sites.some((s) => s.id === id))
      g.atlas.sites.push({ ...q, id, name: stops[i], type: "riddle" });
    if (
      !a.wins[i] &&
      Math.hypot(p.x - q.x - 0.5, p.z - q.z - 0.5, p.y - q.y) < 4 &&
      g.nearPuzzle !== id
    ) {
      g.nearPuzzle = id;
      g.tell(i === 3 ? "在金星下挖一格！" : "按 K 玩「" + stops[i] + "」");
    }
  }
  if (g.time < 0.21 || g.time > 0.8) g.sawNight = true;
  if (g.sawNight && g.time > 0.25 && g.time < 0.45) unlock(g, 4);
  if (
    ["meadow", "desert", "jungle", "mountain", "cave"].every(
      (id) =>
        g.exploration.biomes.includes(id) ||
        g.atlas.sites.some((s) => s.id.startsWith("region-" + id + "-")),
    )
  )
    unlock(g, 6);
  for (const b of g.animals) {
    if (b.tamed || Math.hypot(p.x - b.x, p.z - b.z, p.y - b.y) < 7)
      collect(g, b.kind);
    if (b.tamed && b.love >= 16) unlock(g, 7);
  }
  if (g.campaign.wins.some(Boolean)) unlock(g, 8);
  for (const s of g.slots) if (s) collect(g, s.id);
  if (g.target) collect(g, g.target.id);
  if (pages.every(([, l]) => l.every(([id]) => a.seen.includes(id))))
    unlock(g, 9);
}
export function uncover(g, x, y, z, id) {
  collect(g, id);
  const a = g.album,
    t = a?.locations[3];
  if (
    !t ||
    a.wins[3] ||
    !a.wins.slice(0, 3).every(Boolean) ||
    x !== t.x ||
    y !== t.y - 1 ||
    z !== t.z ||
    g.world.get(x, y, z)
  )
    return;
  if (!g.modify(x, y, z, 32)) return;
  const slots = Array(27).fill(null);
  [159, 160, 158, 139, 135, 136].forEach(
    (id, i) => (slots[i] = stack(id, i === 2 ? 5 : 1)),
  );
  g.entities[[x, y, z]] = { type: "chest", slots };
  solve(g, 3);
  g.tell("右键开箱！B 有新图纸，P 有新领结");
}
