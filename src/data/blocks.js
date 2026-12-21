import { decorations, homeParts, mechanism } from "./home.js";
import { crops } from "./garden.js";
import { TRAIL } from "./expedition.js";
import { PALETTE } from "./constants.js";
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
  block(1, "晨绒草块", PALETTE.grass, { top: 45, bottom: 2, tool: "shovel" }),
  block(2, "暖栗土", PALETTE.dirt, { tool: "shovel" }),
  block(3, "雾纹石", PALETTE.stone, {
    hardness: 2.1,
    tool: "pick",
    level: 1,
    drop: 4,
  }),
  block(4, "溪磨石", "#929f9f", { hardness: 1.8, tool: "pick", level: 1 }),
  block(5, "蜜金沙", "#e8d59f", { hardness: 0.5, tool: "shovel", fall: true }),
  block(6, "浅湾砾", "#aaa396", { hardness: 0.6, tool: "shovel", fall: true }),
  block(7, "柔灰泥", "#b2b9b4", { tool: "shovel", drop: 106, amount: 4 }),
  block(8, "深根岩", "#596970", { hardness: Infinity }),
  block(9, "蜜木原木", PALETTE.wood, {
    top: 46,
    bottom: 46,
    hardness: 1.35,
    tool: "axe",
  }),
  block(10, "杏白原木", "#efe6ce", {
    top: 47,
    bottom: 47,
    hardness: 1.35,
    tool: "axe",
  }),
  block(11, "蜜木板", "#d7a369", { hardness: 1, tool: "axe" }),
  block(12, "杏白木板", "#ead5a0", { hardness: 1, tool: "axe" }),
  block(13, "蜜木树叶", PALETTE.leaves, {
    hardness: 0.25,
    cutout: true,
    tool: "shears",
  }),
  block(14, "杏白树叶", "#91b85b", {
    hardness: 0.25,
    cutout: true,
    tool: "shears",
  }),
  block(15, "墨星煤石", "#555d5b", {
    hardness: 2.5,
    tool: "pick",
    level: 1,
    drop: 102,
  }),
  block(16, "赤斑铁石", "#c29b80", {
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
  block(18, "晴透玻璃", "#c0e6db", { hardness: 0.4, transparent: true }),
  block(19, "暖陶砖", "#d18c70", { hardness: 1.8, tool: "pick", level: 1 }),
  block(20, "晴纹石砖", "#a4b6b2", { hardness: 1.8, tool: "pick", level: 1 }),
  block(21, "琥珀砂岩", "#e6cd92", { hardness: 1.2, tool: "pick", level: 1 }),
  block(22, "奶油织物", PALETTE.cream, { hardness: 0.45 }),
  block(23, "暖金织物", PALETTE.gold, { hardness: 0.45 }),
  block(24, "湖蓝织物", PALETTE.water, { hardness: 0.45 }),
  block(25, "珊瑚织物", PALETTE.coral, { hardness: 0.45 }),
  block(26, "蜜木小门", PALETTE.wood, {
    shape: "door",
    hardness: 1,
    tool: "axe",
  }),
  block(27, "蜜木围栏", "#ba925f", {
    shape: "fence",
    hardness: 1,
    tool: "axe",
  }),
  block(28, "蜜木台阶", "#d5a065", {
    shape: "stairs",
    hardness: 1,
    tool: "axe",
    tile: 11,
  }),
  block(29, "蜜木矮板", "#d5a065", {
    shape: "slab",
    hardness: 1,
    tool: "axe",
    tile: 11,
  }),
  block(30, "巧手工作台", "#bd8d56", {
    top: 48,
    bottom: 11,
    hardness: 1.2,
    tool: "axe",
    use: "craft",
  }),
  block(31, "暖芯熔炉", "#8f9d9d", {
    top: 3,
    bottom: 3,
    hardness: 2,
    tool: "pick",
    level: 1,
    use: "furnace",
  }),
  block(32, "蜜纹收纳箱", "#c79857", {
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
  block(34, "暖芯火把", PALETTE.gold, {
    shape: "torch",
    solid: false,
    hardness: 0.1,
  }),
  block(35, "晴蓝水", PALETTE.water, {
    solid: false,
    transparent: true,
    hardness: Infinity,
    hidden: true,
  }),
  block(36, "小阳花", PALETTE.gold, {
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
  }),
  block(37, "珊铃花", PALETTE.coral, {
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
  block(39, "杏白树苗", "#91b85b", {
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
  }),
  block(40, "暖苗田", "#94704d", {
    top: 52,
    bottom: 2,
    shape: "farmland",
    tool: "shovel",
    drop: 2,
    hidden: true,
  }),
  block(41, "金穗幼苗", "#8fb95c", {
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
    drop: 108,
    hidden: true,
  }),
  block(42, "晴穗麦", "#e8c86e", {
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
    drop: 109,
    hidden: true,
  }),
  block(43, "蜜木门楣", PALETTE.wood, {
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
// New block ids use separate atlas tile ids; old saves retain every original id.
for (const b of [
  block(45, "霜绒雪块", "#eff4ef", {
    tile: 64,
    top: 64,
    bottom: 3,
    tool: "shovel",
    hardness: 0.4,
  }),
  block(46, "圆臂仙掌", "#77aa69", {
    tile: 65,
    top: 66,
    bottom: 66,
    shape: "cactus",
    hardness: 0.5,
  }),
  block(47, "风枝草", "#b39a65", {
    tile: 67,
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
  }),
  block(48, "垂铃藤", "#468c5b", {
    tile: 68,
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
  }),
  block(49, "节节青竹", "#a2bb65", {
    tile: 69,
    shape: "bamboo",
    hardness: 0.5,
    tool: "axe",
  }),
  block(50, "暖木轨", "#a6b9b5", {
    tile: 70,
    shape: "rail",
    solid: false,
    cutout: true,
    hardness: 0.4,
  }),
  block(51, "萤蓝晶簇", "#75d9db", {
    tile: 71,
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.4,
    glow: true,
  }),
  block(52, "蜜灯菇", "#f1d381", {
    tile: 72,
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.1,
    glow: true,
  }),
  block(53, "岚松针叶", "#5c9276", {
    tile: 73,
    top: 73,
    bottom: 73,
    hardness: 0.25,
    cutout: true,
    tool: "shears",
  }),
  block(54, "阔心藤叶", "#4d9657", {
    tile: 74,
    top: 74,
    bottom: 74,
    hardness: 0.25,
    cutout: true,
    tool: "shears",
  }),
  block(55, "藤纹原木", "#ad8057", {
    tile: 75,
    top: 46,
    bottom: 46,
    hardness: 1.35,
    tool: "axe",
  }),
  block(57, "星铃花", "#c481eb", {
    tile: 81,
    shape: "plant",
    solid: false,
    cutout: true,
    hardness: 0.15,
    glow: true,
  }),
  block(58, "暮紫浮岩", "#80739f", { tile: 82, tool: "pick", hardness: 1.4 }),
  block(59, "云灰石阶", "#9aa6b2", {
    tile: 20,
    shape: "stairs",
    tool: "pick",
    hardness: 1.3,
  }),
  block(60, "澄蓝晶簇", "#64c7d6", { tile: 83, tool: "pick", hardness: 1.3 }),
  block(56, "岚松原木", "#8f7859", {
    tile: 76,
    top: 47,
    bottom: 47,
    hardness: 1.35,
    tool: "axe",
  }),
]) {
  if (b.top === b.id) b.top = b.tile;
  if (b.bottom === b.id) b.bottom = b.tile;
  BLOCKS[b.id] = b;
}
BLOCKS[63] = block(63, "棉云方块", "#fff4d7", {
  hardness: Infinity,
  hidden: true,
});
for (const d of TRAIL)
  BLOCKS[d.ore] = block(d.ore, d.name + "矿", d.color, {
    hardness: 2.2,
    tool: "pick",
    level: d.level,
    drop: d.gem,
    amount: 2,
    region: d.region,
  });
BLOCKS[89] = block(89, "扇影棕叶", "#9bac4d", { cutout: true, hardness: 0.24 });
BLOCKS[90] = block(90, "藤毯土", "#438965", {
  tool: "shovel",
  bottom: 2,
  drop: 2,
});
BLOCKS[91] = block(91, "岚尖花", "#a7eaf9", {
  cutout: true,
  shape: "plant",
  solid: false,
  hardness: 0.1,
});
for (const [id, name, color] of [
  [92, "绒点伞瓦", "#e35d48"],
  [93, "奶油伞柱", "#ffe8bd"],
  [94, "赤阳砂砖", "#ce7851"],
  [95, "雨纹玉砖", "#328773"],
  [96, "日穗灯", "#fdbb47"],
  [97, "霜蓝石砖", "#85acca"],
  [98, "铜扣木梁", "#88604b"],
  [99, "暮紫刻砖", "#644c92"],
  [100, "梦晶灯", "#b887fc"],
]) {
  BLOCKS[id] = block(id, name, color, {
    hardness: 1.4,
    tool: id === 92 || id === 93 || id === 98 ? "axe" : "pick",
  });
}
for (const [id, tile, name] of [
  [61, 101, "待点亮的菱形灯"],
  [62, 102, "亮起的菱形灯"],
  [64, 103, "双灯宝箱"],
  [65, 104, "登云星台"],
  [66, 105, "归山星台"],
]) {
  BLOCKS[id] = block(id, name, "#68cfc4", {
    tile,
    top: tile,
    bottom: tile,
    hardness: Infinity,
    hidden: true,
    use: "relic",
  });
}
BLOCKS[67] = block(67, "金穗釉砖", "#ffb83b", {
  tile: 106,
  top: 106,
  bottom: 106,
  tool: "pick",
  hardness: 1.6,
});
for (const c of crops)
  for (let stage = 0; stage < 3; stage++) {
    const id = c.first + stage,
      tile = 107 + id - 68;
    BLOCKS[id] = block(
      id,
      c.name + ["苗", " · 长大中", " · 成熟"][stage],
      c.color,
      {
        tile,
        top: tile,
        bottom: tile,
        shape: "plant",
        solid: false,
        cutout: true,
        hardness: 0.1,
        drop: c.seed,
        hidden: true,
        plantHeight: [0.53, 0.78, 0.97][stage],
      },
    );
  }
for (const [id, name, tile, color, shape] of decorations)
  BLOCKS[id] = block(id, name, color, {
    tile,
    top: tile,
    bottom: tile,
    shape,
    solid: ![146, 147, 148, 149].includes(id),
    transparent: id === 130 || id === 131,
    glow: [139, 145, 154, 155, 156, 157].includes(id),
    hidden: id === 161 || (id >= 142 && id <= 144) || (id >= 154 && id <= 156),
    drop: id === 161 ? 139 : shape === "twin" ? 141 : id,
    tool: "axe",
    hardness: 0.55,
  });
export const bid = (code) => code & 255;
export const rot = (code) => (code >> 8) & 3;
export const isOpen = (code) => !!(code & 1024);
export const DIRECTIONS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export function boxes(code, forRay = false) {
  const b = BLOCKS[bid(code)];
  if (!b || (!b.solid && !forRay)) return [];
  let a;
  switch (b.shape) {
    case "wire":
    case "pad":
    case "lever":
    case "button":
    case "mover":
    case "reaper":
    case "cart":
      a = mechanism(b.shape, isOpen(code));
      break;
    case "table":
    case "rug":
    case "pot":
    case "frame":
    case "dim":
    case "chair":
    case "sofa":
    case "shelf":
    case "lamp":
    case "gate":
    case "twin":
    case "post":
      a = homeParts(b.shape, b.id, isOpen(code));
      break;
    case "cactus":
      a = [[0.08, 0, 0.08, 0.92, 1, 0.92]];
      break;
    case "bamboo":
      a = [[0.36, 0, 0.36, 0.64, 1, 0.64]];
      break;
    case "rail":
      a = [[0, 0, 0, 1, 0.07, 1]];
      break;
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
      if (b.id === 36 || b.id === 37) {
        a = [[0.195, 0, 0.195, 0.805, 0.65, 0.805]];
        break;
      }
      a = [
        [
          0.15,
          0,
          0.15,
          0.85,
          b.plantHeight || (bid(code) === 41 ? 0.55 : 0.9),
          0.85,
        ],
      ];
      break;
    default:
      a = [[0, 0, 0, 1, bid(code) === 35 ? 0.88 : 1, 1]];
  }
  let r = rot(code) + (b.shape === "door" && isOpen(code) ? 1 : 0);
  while (r-- > 0)
    a = a.map(([x, y, z, X, Y, Z, ...extra]) => [
      1 - Z,
      y,
      x,
      1 - z,
      Y,
      X,
      ...extra,
    ]);
  return a;
}
