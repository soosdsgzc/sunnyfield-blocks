export const MAP_TYPES = [
  {
    id: "classic",
    name: "晴野全景",
    short: "五色群系与小镇",
    description: "从原野向外走约 300 格到沙海、600 格到雨林、900 格到雪峰。每一区都能向下探索。",
    accent: "#83bd55",
  },
  {
    id: "meadow",
    name: "花原溪谷",
    short: "花海与小溪",
    description: "开阔花原，缓缓流过的溪水，适合农场和大花园。",
    accent: "#ed816a",
  },
  {
    id: "islands",
    name: "珊瑚海岛",
    short: "海湾与群岛",
    description: "沙滩环绕的小岛，向远方搭桥，发现新的海岸。",
    accent: "#49bfd0",
  },
  {
    id: "highlands",
    name: "青岚山岭",
    short: "山峰与岩谷",
    description: "高低错落的石山与山谷，适合山间小屋和观景台。",
    accent: "#8ca3aa",
  },
];
export const normalizeMap = (type) =>
  MAP_TYPES.some((m) => m.id === type) ? type : "classic";
