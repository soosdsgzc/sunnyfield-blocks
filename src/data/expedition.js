// Order is also the craft path. The pick from the previous region unlocks the next ore.
export const TRAIL = [
  ["meadow", "芽露", "芽耳兔", "bunny", "#a3dd58", "#fff2cf", "#779743"],
  ["desert", "蜜珀", "绒尾狐", "fennec", "#ffad45", "#ffe2aa", "#dc733e"],
  ["jungle", "碧羽", "青冠雀", "finch", "#26d8a1", "#66d6bb", "#21665f"],
  ["mountain", "霜铃", "雪团鹿", "fawn", "#69ceff", "#eff6ff", "#5f99ce"],
  ["cave", "夜萤", "星鳍龙", "drake", "#dc92ff", "#bd95ef", "#644da5"],
].map(([region, name, friend, kind, color, fur, accent], i) => ({
  region,
  name,
  friend,
  kind,
  color,
  fur,
  accent,
  index: i,
  ore: 84 + i,
  gem: 115 + i,
  pick: 270 + i,
  boots: 280 + i,
  level: i === 0 ? 1 : 3 + i,
  requires: i ? 269 + i : 200,
}));
export const byKind = Object.fromEntries(TRAIL.map((d) => [d.kind, d]));
export const byRegion = Object.fromEntries(TRAIL.map((d) => [d.region, d]));
export const newFriends = [
  {
    kind: "pony",
    friend: "栗绒小马",
    region: "meadow",
    color: "#edaa54",
    fur: "#c77a46",
    accent: "#793d31",
    index: 5,
  },
  {
    kind: "panda",
    friend: "枫叶浣熊",
    region: "jungle",
    color: "#fba355",
    fur: "#e88346",
    accent: "#693831",
    index: 6,
  },
];
for (const d of newFriends) byKind[d.kind] = d;
