export const CHUNK = 16,
  HEIGHT = 64,
  SEA = 15,
  EYE = 1.62,
  RADIUS = 0.29,
  BODY = 1.78;
export const PALETTE = {
  sky: "#70cffe",
  grass: "#83bd55",
  dirt: "#b7794a",
  stone: "#9fa8b0",
  water: "#49bfd0",
  wood: "#d49a54",
  leaves: "#4a9e5c",
  cream: "#fff4d7",
  gold: "#f2b849",
  coral: "#ed816a",
  ink: "#354a4b",
};
const block = (id, name, color, opts = {}) => ({
  id,
  name,
  color,
  tile: id,
  top: id,
  bottom: id,
  hardness: 0.65,
  solid: true,
  stack: 64,
  ...opts,
});
export const BLOCKS = [
  null,
  block(1, "草方块", PALETTE.grass, { top: 45, bottom: 2, tool: "shovel" }),
  block(2, "泥土", PALETTE.dirt, { tool: "shovel" }),
  block(3, "石头", PALETTE.stone, {
    hardness: 2.1,
    tool: "pick",
    level: 1,
    drop: 4,
  }),
  block(4, "圆石", "#929f9f", { hardness: 1.8, tool: "pick", level: 1 }),
  block(5, "沙", "#e8d59f", { hardness: 0.5, tool: "shovel", fall: true }),
  block(6, "砂砾", "#aaa396", { hardness: 0.6, tool: "shovel", fall: true }),
  block(7, "黏土", "#b2b9b4", { tool: "shovel", drop: 106, amount: 4 }),
  block(8, "基岩", "#596970", { hardness: Infinity }),
  block(9, "蜜木原木", PALETTE.wood, {
    top: 46,
    bottom: 46,
    hardness: 1.35,
    tool: "axe",
  }),
  block(10, "白桦原木", "#efe6ce", {
    top: 47,
    bottom: 47,
    hardness: 1.35,
    tool: "axe",
  }),
  block(11, "蜜木板", "#d7a369", { hardness: 1, tool: "axe" }),
  block(12, "白桦木板", "#ead5a0", { hardness: 1, tool: "axe" }),
  block(13, "蜜木树叶", PALETTE.leaves, {
    hardness: 0.25,
    cutout: true,
    tool: "shears",
  }),
  block(14, "白桦树叶", "#91b85b", {
    hardness: 0.25,
    cutout: true,
    tool: "shears",
  }),
  block(15, "煤矿石", "#555d5b", {
    hardness: 2.5,
    tool: "pick",
    level: 1,
    drop: 102,
  }),
  block(16, "铁矿石", "#c29b80", {
    hardness: 3,
    tool: "pick",
    level: 2,
    drop: 103,
  }),
  block(17, "晴晶矿石", "#65d7d0", {
    hardness: 3.7,
    tool: "pick",
    level: 3,
    drop: 105,
  }),
  block(18, "玻璃", "#c0e6db", { hardness: 0.4, transparent: true }),
  block(19, "陶砖", "#d18c70", { hardness: 1.8, tool: "pick", level: 1 }),
  block(20, "石砖", "#a4b6b2", { hardness: 1.8, tool: "pick", level: 1 }),
  block(21, "砂岩", "#e6cd92", { hardness: 1.2, tool: "pick", level: 1 }),
  block(22, "奶油织物", PALETTE.cream, { hardness: 0.45 }),
  block(23, "暖金织物", PALETTE.gold, { hardness: 0.45 }),
  block(24, "湖蓝织物", PALETTE.water, { hardness: 0.45 }),
  block(25, "珊瑚织物", PALETTE.coral, { hardness: 0.45 }),
  block(26, "木门", PALETTE.wood, { shape: "door", hardness: 1, tool: "axe" }),
  block(27, "木栅栏", "#ba925f", { shape: "fence", hardness: 1, tool: "axe" }),
  block(28, "木楼梯", "#d5a065", {
    shape: "stairs",
    hardness: 1,
    tool: "axe",
    tile: 11,
  }),
  block(29, "木半砖", "#d5a065", {
    shape: "slab",
    hardness: 1,
    tool: "axe",
    tile: 11,
  }),
  block(30, "工作台", "#bd8d56", {
    top: 48,
    bottom: 11,
    hardness: 1.2,
    tool: "axe",
    use: "craft",
  }),
  block(31, "熔炉", "#8f9d9d", {
    top: 3,
    bottom: 3,
    hardness: 2,
    tool: "pick",
    level: 1,
    use: "furnace",
  }),
  block(32, "箱子", "#c79857", {
    top: 11,
    bottom: 11,
    hardness: 1.2,
    tool: "axe",
    use: "chest",
  }),
  block(33, "暖暖床", PALETTE.coral, {
    shape: "bed",
    hardness: 0.7,
    tool: "axe",
    use: "bed",
  }),
  block(34, "火把", PALETTE.gold, {
    shape: "torch",
    solid: false,
    hardness: 0.1,
  }),
  block(35, "水", PALETTE.water, {
    solid: false,
    transparent: true,
    hardness: Infinity,
    hidden: true,
  }),
  block(36, "金盏花", PALETTE.gold, {
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
  }),
  block(37, "珊瑚花", PALETTE.coral, {
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
  }),
  block(38, "蜜木树苗", PALETTE.leaves, {
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
  }),
  block(39, "白桦树苗", "#91b85b", {
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
  }),
  block(40, "耕地", "#94704d", {
    top: 52,
    bottom: 2,
    shape: "farmland",
    tool: "shovel",
    drop: 2,
    hidden: true,
  }),
  block(41, "麦苗", "#8fb95c", {
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
    drop: 108,
    hidden: true,
  }),
  block(42, "金麦穗", "#e8c86e", {
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
    drop: 109,
    hidden: true,
  }),
  block(43, "木门上半", PALETTE.wood, {
    shape: "door",
    hardness: 1,
    tool: "axe",
    tile: 26,
    drop: 26,
    hidden: true,
  }),
  block(44, "暖暖床尾", PALETTE.coral, {
    shape: "bed",
    hardness: 0.7,
    tool: "axe",
    use: "bed",
    tile: 33,
    drop: 33,
    hidden: true,
  }),
];
export const ITEMS = Object.fromEntries(
  BLOCKS.filter(Boolean).map((b) => [b.id, b]),
);
for (const [id, name, color, icon] of [
  [101, "木棒", "#b78651", "stick"],
  [102, "煤", "#465558", "coal"],
  [103, "粗铁", "#be9b83", "ore"],
  [104, "铁锭", "#c4dad4", "ingot"],
  [105, "晴晶", "#69d9ce", "gem"],
  [106, "黏土团", "#b3bab4", "ball"],
  [107, "陶砖片", "#d18c70", "ingot"],
  [108, "麦种", "#a9c36b", "seeds"],
  [109, "小麦", "#e8c86e", "wheat"],
  [110, "面包", "#d8a05d", "bread"],
  [111, "苹果", "#ed816a", "apple"],
  [112, "水桶", "#79c7d0", "bucket"],
  [113, "剪刀", "#c4dad4", "shears"],
  [114, "空桶", "#a9c4c4", "bucket"],
])
  ITEMS[id] = {
    id,
    name,
    color,
    icon,
    stack: id === 112 || id === 114 ? 1 : 64,
  };
ITEMS[113].tool = "shears";
ITEMS[113].durability = 180;
ITEMS[113].stack = 1;
const toolNames = { pick: "镐", axe: "斧", shovel: "铲", hoe: "锄" };
for (let tier = 1; tier <= 3; tier++)
  for (const [i, type] of ["pick", "axe", "shovel", "hoe"].entries()) {
    const id = 200 + (tier - 1) * 4 + i;
    ITEMS[id] = {
      id,
      name: ["", "木", "石", "铁"][tier] + toolNames[type],
      color: ["", "#c99b60", "#9caeac", "#c4dad4"][tier],
      tool: type,
      tier,
      icon: type,
      stack: 1,
      durability: [0, 64, 140, 280][tier],
    };
  }
export const item = (id) => ITEMS[id] || null;
export const bid = (code) => code & 255;
export const rot = (code) => (code >> 8) & 3;
export const isOpen = (code) => !!(code & 1024);
export const DIRECTIONS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export function hash(x, z, seed = 42) {
  let h =
    Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed, 144269);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function noise(x, z, seed = 42) {
  const a = Math.floor(x),
    b = Math.floor(z);
  let u = x - a,
    v = z - b;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return (
    (hash(a, b, seed) * (1 - u) + hash(a + 1, b, seed) * u) * (1 - v) +
    (hash(a, b + 1, seed) * (1 - u) + hash(a + 1, b + 1, seed) * u) * v
  );
}
export function boxes(code, forRay = false) {
  const b = BLOCKS[bid(code)];
  if (!b || (!b.solid && !forRay)) return [];
  let a;
  switch (b.shape) {
    case "slab":
      a = [[0, 0, 0, 1, 0.5, 1]];
      break;
    case "stairs":
      a = [
        [0, 0, 0, 1, 0.5, 1],
        [0, 0.5, 0, 1, 1, 0.5],
      ];
      break;
    case "bed":
      a = [[0, 0, 0, 1, 0.52, 1]];
      break;
    case "farmland":
      a = [[0, 0, 0, 1, 0.92, 1]];
      break;
    case "door":
      a = [[0, 0, 0, 1, 1, 0.14]];
      break;
    case "fence":
      a = [
        [0.35, 0, 0.35, 0.65, forRay ? 1 : 1.4, 0.65],
        [0, 0.38, 0.42, 1, 0.55, 0.58],
        [0, 0.78, 0.42, 1, 0.95, 0.58],
      ];
      break;
    case "torch":
      a = [[0.41, 0, 0.41, 0.59, 0.76, 0.59]];
      break;
    case "plant":
      a = [[0.15, 0, 0.15, 0.85, bid(code) === 41 ? 0.55 : 0.9, 0.85]];
      break;
    default:
      a = [[0, 0, 0, 1, bid(code) === 35 ? 0.88 : 1, 1]];
  }
  let r = rot(code) + (b.shape === "door" && isOpen(code) ? 1 : 0);
  while (r-- > 0) a = a.map(([x, y, z, X, Y, Z]) => [1 - Z, y, x, 1 - z, Y, X]);
  return a;
}
export const RECIPES = [];
function recipe(name, out, count, pattern, station = "hand") {
  const p = pattern.map((r) => r.slice());
  const need = {};
  p.flat()
    .filter(Boolean)
    .forEach((id) => (need[id] = (need[id] || 0) + 1));
  RECIPES.push({ name, out, count, pattern: p, station, need });
}
recipe("蜜木板", 11, 4, [[9]]);
recipe("白桦木板", 12, 4, [[10]]);
for (const p of [11]) {
  recipe("木棒", 101, 4, [[p], [p]]);
  recipe("工作台", 30, 1, [
    [p, p],
    [p, p],
  ]);
  recipe(
    "箱子",
    32,
    1,
    [
      [p, p, p],
      [p, 0, p],
      [p, p, p],
    ],
    "bench",
  );
  recipe(
    "木门",
    26,
    1,
    [
      [p, p],
      [p, p],
      [p, p],
    ],
    "bench",
  );
  recipe("木半砖", 29, 6, [[p, p, p]], "bench");
  recipe(
    "木楼梯",
    28,
    4,
    [
      [p, 0, 0],
      [p, p, 0],
      [p, p, p],
    ],
    "bench",
  );
  recipe(
    "木栅栏",
    27,
    3,
    [
      [p, 101, p],
      [p, 101, p],
    ],
    "bench",
  );
  recipe(
    "暖暖床",
    33,
    1,
    [
      [22, 22, 22],
      [p, p, p],
    ],
    "bench",
  );
}
recipe(
  "熔炉",
  31,
  1,
  [
    [4, 4, 4],
    [4, 0, 4],
    [4, 4, 4],
  ],
  "bench",
);
recipe("火把", 34, 4, [[102], [101]]);
recipe("砂岩", 21, 1, [
  [5, 5],
  [5, 5],
]);
recipe("石砖", 20, 4, [
  [3, 3],
  [3, 3],
]);
recipe("陶砖", 19, 1, [
  [107, 107],
  [107, 107],
]);
recipe("暖金织物", 23, 1, [[22, 36]]);
recipe("珊瑚织物", 25, 1, [[22, 37]]);
recipe("湖蓝织物", 24, 1, [[22, 105]]);
recipe("面包", 110, 1, [[109, 109, 109]], "bench");
recipe("剪刀", 113, 1, [
  [0, 104],
  [104, 0],
]);
recipe(
  "空桶",
  114,
  1,
  [
    [104, 0, 104],
    [0, 104, 0],
  ],
  "bench",
);
for (let tier = 1; tier <= 3; tier++) {
  const m = [0, 11, 4, 104][tier],
    s = 101,
    base = 200 + (tier - 1) * 4;
  recipe(
    ITEMS[base].name,
    base,
    1,
    [
      [m, m, m],
      [0, s, 0],
      [0, s, 0],
    ],
    "bench",
  );
  recipe(
    ITEMS[base + 1].name,
    base + 1,
    1,
    [
      [m, m],
      [m, s],
      [0, s],
    ],
    "bench",
  );
  recipe(ITEMS[base + 2].name, base + 2, 1, [[m], [s], [s]], "bench");
  recipe(
    ITEMS[base + 3].name,
    base + 3,
    1,
    [
      [m, m],
      [0, s],
      [0, s],
    ],
    "bench",
  );
}
export const SMELT = { 103: 104, 5: 18, 7: 19, 106: 107, 4: 3 };
export const FUELS = {
  102: 40,
  9: 10,
  10: 10,
  11: 5,
  12: 5,
  101: 2.5,
  38: 2,
  39: 2,
};
export function stack(id, n = 1) {
  return { id, n, dur: ITEMS[id]?.durability || 0 };
}
export function countItems(slots, id) {
  return slots.reduce((n, s) => n + (s?.id === id ? s.n : 0), 0);
}
export function addItems(slots, id, n = 1, dur) {
  const def = ITEMS[id];
  if (!def) return n;
  const max = def.stack || 64;
  for (const s of slots)
    if (s?.id === id && max > 1 && s.n < max) {
      const k = Math.min(n, max - s.n);
      s.n += k;
      n -= k;
      if (!n) return 0;
    }
  for (let i = 0; i < slots.length; i++)
    if (!slots[i]) {
      const k = Math.min(n, max);
      slots[i] = stack(id, k);
      if (dur != null) slots[i].dur = dur;
      n -= k;
      if (!n) return 0;
    }
  return n;
}
export function removeItems(slots, id, n) {
  if (countItems(slots, id) < n) return false;
  for (let i = 0; i < slots.length && n; i++) {
    const s = slots[i];
    if (s?.id !== id) continue;
    const k = Math.min(n, s.n);
    s.n -= k;
    n -= k;
    if (!s.n) slots[i] = null;
  }
  return true;
}
export function countIngredient(slots, id) {
  return id === 11
    ? countItems(slots, 11) + countItems(slots, 12)
    : countItems(slots, id);
}
function removeIngredient(slots, id, n) {
  if (id !== 11) return removeItems(slots, id, n);
  const honey = Math.min(n, countItems(slots, 11));
  removeItems(slots, 11, honey);
  return removeItems(slots, 12, n - honey);
}
export function canCraft(slots, r, bench = false) {
  return (
    (r.station !== "bench" || bench) &&
    Object.entries(r.need).every(([id, n]) => countIngredient(slots, +id) >= n)
  );
}
export function craft(slots, r, bench = false) {
  if (!canCraft(slots, r, bench)) return false;
  const next = slots.map((s) => (s ? { ...s } : null));
  Object.entries(r.need).forEach(([id, n]) => removeIngredient(next, +id, n));
  if (addItems(next, r.out, r.count)) return false;
  slots.splice(0, slots.length, ...next);
  return true;
}
function trim(grid) {
  let rows = grid.map((r) => r.slice());
  while (rows.length && rows[0].every((x) => !x)) rows.shift();
  while (rows.length && rows.at(-1).every((x) => !x)) rows.pop();
  if (!rows.length) return [];
  let lo = rows[0].length,
    hi = -1;
  rows.forEach((r) =>
    r.forEach((x, i) => {
      if (x) {
        lo = Math.min(lo, i);
        hi = Math.max(hi, i);
      }
    }),
  );
  return rows.map((r) => r.slice(lo, hi + 1));
}
export function matchRecipe(slots, width) {
  const g = trim(
    Array.from({ length: width }, (_, y) =>
      Array.from({ length: width }, (_, x) => slots[y * width + x]?.id || 0),
    ),
  );
  return RECIPES.find(
    (r) =>
      (width === 3 || r.station === "hand") &&
      JSON.stringify(
        trim(r.pattern).map((row) => row.map((id) => (id === 12 ? 11 : id))),
      ) ===
        JSON.stringify(g.map((row) => row.map((id) => (id === 12 ? 11 : id)))),
  );
}
export function inventory() {
  return Array(36).fill(null);
}
