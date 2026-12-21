import { crops } from "./garden.js";
import { TRAIL } from "./expedition.js";
import { BLOCKS } from "./blocks.js";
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
for (const [id, name, color, damage, durability] of [
  [220, "木剑", "#d49a54", 4, 80],
  [221, "石剑", "#9fa8b0", 6, 160],
  [222, "铁剑", "#c4dad4", 8, 320],
])
  ITEMS[id] = {
    id,
    name,
    color,
    damage,
    durability,
    tool: "sword",
    icon: "sword",
    stack: 1,
  };
for (const [id, name, color, equipSlot, defense, durability] of [
  [230, "旅行头盔", "#83bd55", "head", 1, 100],
  [231, "旅行护甲", "#d49a54", "body", 2, 140],
  [232, "软底靴", "#a67b4b", "feet", 1, 100],
  [240, "铁头盔", "#c4dad4", "head", 3, 220],
  [241, "铁护甲", "#b4cbc5", "body", 5, 300],
  [242, "铁靴", "#9fb8b3", "feet", 2, 220],
  [250, "木盾", "#d49a54", "offhand", 0, 160],
  [260, "星云披风", "#49bfd0", "cape", 0, 1000],
])
  ITEMS[id] = {
    id,
    name,
    color,
    equipSlot,
    defense,
    durability,
    icon: equipSlot,
    stack: 1,
    ...(id === 260 ? { fallReduction: 0.5, hidden: true } : {}),
  };
ITEMS[261] = {
  id: 261,
  name: "云端纪念章",
  color: "#f2b849",
  icon: "star",
  stack: 1,
  hidden: true,
};
export const item = (id) => ITEMS[id] || null;

for (const d of TRAIL) {
  ITEMS[d.gem] = {
    id: d.gem,
    name: d.name + "晶片",
    icon: "gem",
    stack: 64,
    color: d.color,
  };
  ITEMS[d.pick] = {
    id: d.pick,
    name: d.name + "镐",
    icon: "pick",
    tool: "pick",
    stack: 1,
    color: d.color,
    tier: 4 + d.index,
    durability: 340 + 100 * d.index,
  };
  ITEMS[d.boots] = {
    id: d.boots,
    name: d.name + "轻靴",
    icon: "feet",
    equipSlot: "feet",
    defense: 3 + d.index,
    fallReduction: 0.15 + 0.08 * d.index,
    stack: 1,
    color: d.color,
    durability: 220 + 80 * d.index,
  };
}

export const ARMORY = [
  ["芽枝木", "#ce9557", 20, 5, 11],
  ["溪纹石", "#98aeba", 94, 8, 115],
  ["蜜光铜", "#ff9c51", 218, 12, 116],
  ["青藤铁", "#8ed2c2", 378, 16, 117],
  ["雪铃晶", "#78ceff", 596, 21, 118],
  ["流星辉", "#f1a7ff", 700, 27, 119],
].map(([name, color, power, damage, cost], rank) => {
  const common = { stack: 1, hidden: true, durability: 9999, color, rank };
  const sword = 300 + rank,
    armor = 310 + rank;
  ITEMS[sword] = {
    ...common,
    id: sword,
    name: name + "剑",
    icon: "sword",
    tool: "sword",
    damage,
  };
  ITEMS[armor] = {
    ...common,
    id: armor,
    name: name + "甲",
    icon: "body",
    equipSlot: "body",
    defense: 2 + rank * 2,
  };
  return { name, color, power, sword, armor, cost };
});
for (const [id, name, color, icon] of [
  [316, "弦月弓", "#38d8da", "bow"],
  [317, "向阳盾", "#ffb637", "offhand"],
  [318, "晴野守护者披风", "#eb7450", "cape"],
])
  ITEMS[id] = {
    id,
    name,
    color,
    icon,
    stack: 1,
    hidden: true,
    durability: 9999,
    ...(id === 316
      ? { tool: "bow", damage: 5 }
      : { equipSlot: icon, defense: 0, fallReduction: id === 318 ? 0.55 : 0 }),
  };

for (const c of crops) {
  ITEMS[c.seed] = {
    id: c.seed,
    name: c.name + "种子",
    color: c.color,
    stack: 64,
    icon: "packet",
  };
  ITEMS[c.food] = {
    id: c.food,
    name: c.name,
    color: c.color,
    stack: 64,
    icon: "produce",
    nutrition: c.food === 325 ? 4 : 3,
  };
}
ITEMS[326] = {
  id: 326,
  name: "彩虹田园碗",
  color: "#ffa129",
  stack: 64,
  icon: "bowl",
  nutrition: 12,
};

ITEMS[327] = {
  id: 327,
  name: "暖窝蛋",
  color: "#ffdda0",
  stack: 64,
  icon: "produce",
};
ITEMS[328] = {
  id: 328,
  name: "朝霞蛋饼",
  color: "#f5b43f",
  stack: 64,
  icon: "bowl",
  nutrition: 9,
};
