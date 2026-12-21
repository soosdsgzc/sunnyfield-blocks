import { hash, noise } from "./noise.js";
export const storySites = [
  {
    x: -196,
    y: 75,
    z: -34,
    id: "fir-bell",
    name: "松果钟楼",
    type: "spire",
    region: "fir",
    biome: "蜜雪杉林",
    guardian: "松饼角鹿王",
    radius: 10,
  },
  {
    x: 196,
    y: 61,
    z: -34,
    id: "reef-song",
    name: "珊瑚回音殿",
    type: "spire",
    region: "reef",
    biome: "泡泡蓝湾",
    guardian: "星浪鳐王",
    radius: 10,
  },
];
export const secret = {
  x: 217,
  y: 62,
  z: -49,
  name: "月牙藏宝洞",
  type: "cache",
  id: "moon-cache",
  radius: 4,
};
export function nearIsle(x, z) {
  return storySites.find((s) => Math.hypot(x - s.x, z - s.z) < 42);
}
function floorY(s, x, z, h, seed) {
  const d = Math.hypot(x - s.x, z - s.z),
    reef = s.region === "reef";
  const n = noise(x / 9, z / 9, seed + 543) - 0.5;
  const t = Math.max(0, Math.min(1, (d - 32 + n * 6) / 14));
  const y =
    s.y +
    Math.round(n * (reef ? 5 : 9) * Math.min(1, Math.max(0, (d - 10) / 12)));
  return Math.round(y + (h - y) * t * t * (3 - 2 * t));
}
export function localArea(s, x, y, z, area, seed) {
  const h = floorY(s, x, z, area.height, seed),
    reef = s.region === "reef";
  return {
    ...area,
    height: h,
    depth: Math.max(0, Math.floor(h + 1 - y)),
    id: s.region,
    name: s.biome,
    sky: reef ? "#74e4ef" : "#83ccd5",
    fog: reef ? "#9ae6ea" : "#e4fce2",
  };
}
// Local landmarks occupy two clearings away from village grids and campaign sites.
export function paintIsles(ox, oz, seed, put, column, features, entities) {
  for (const s of storySites) {
    if (Math.abs(s.x - ox - 9) > 59 || Math.abs(s.z - oz - 9) > 59) continue;
    const reef = s.region === "reef";
    for (let x = ox; x < ox + 18; x++)
      for (let z = oz; z < oz + 18; z++) {
        const d = Math.hypot(x - s.x, z - s.z);
        if (d >= 49) continue;
        const y = floorY(s, x, z, column(x, z).height, seed);
        for (let j = 56; j <= 110; j++)
          put(
            x,
            j,
            z,
            j < y
              ? j < y - 2
                ? 3
                : reef
                  ? 21
                  : 2
              : j === y
                ? reef
                  ? 5
                  : 1
                : reef && j <= 69
                  ? 35
                  : 0,
          );
        if (d < 10 || d > 38) continue;
        const roll = hash(x, z, seed + 12);
        if (reef && y < 67 && roll > 0.87) {
          const c = roll > 0.96 ? 134 : roll > 0.93 ? 133 : 51;
          put(x, y + 1, z, c);
          if (roll > 0.94) put(x, y + 2, z, 51);
        }
        if (!reef && roll > 0.89) put(x, y + 1, z, roll > 0.97 ? 51 : 37);
      }
    if (!reef)
      for (let x = ox - 3; x <= ox + 20; x++)
        for (let z = oz - 3; z <= oz + 20; z++) {
          const d = Math.hypot(x - s.x, z - s.z);
          if (d < 14 || d > 40 || hash(x, z, seed + 421) < 0.954) continue;
          const y = floorY(s, x, z, column(x, z).height, seed),
            h = 6 + Math.floor(hash(z, x, seed) * 4);
          for (let j = 1; j < h; j++) put(x, y + j, z, 10);
          for (let j = 0; j < h - 2; j++) {
            const r =
              j === 0
                ? 0
                : j % 3 === 0
                  ? 1
                  : Math.min(3, 1 + Math.floor(j / 3));
            for (let a = -r; a <= r; a++)
              for (let b = -r; b <= r; b++)
                if (Math.abs(a) + Math.abs(b) <= r + 1 && (!j || a || b))
                  put(x + a, y + h - j, z + b, 54);
          }
          put(x, y + h + 1, z, 51);
        }
    const B = (x, y, z, id) => put(s.x + x, s.y + y, s.z + z, id);
    if (Math.abs(s.x - ox - 9) < 23 && Math.abs(s.z - oz - 9) < 23)
      features.push(s);
    const wall = reef ? 132 : 11,
      roof = reef ? 133 : 129;
    for (let a = -7; a <= 7; a++)
      for (let b = -7; b <= 7; b++) {
        const r = Math.max(Math.abs(a), Math.abs(b));
        if (Math.abs(a) + Math.abs(b) > 11) continue;
        B(a, 0, b, r === 7 ? 20 : (a + b) % 2 ? wall : reef ? 133 : 12);
        if (r === 6 && Math.abs(a) + Math.abs(b) <= 10) {
          B(a, 6, b, wall);
          B(a, 7, b, roof);
        }
        if (
          (Math.abs(a) === 6 && b % 4 === 0) ||
          (Math.abs(b) === 6 && Math.abs(a) === 4)
        ) {
          for (let j = 1; j <= 5; j++)
            B(a, j, b, j === 3 ? 145 : j === 1 || j === 5 ? 20 : wall);
          B(a, 8, b, 145);
        }
        if (!reef && r >= 3 && r < 6) B(a, 12 - r, b, 129);
      }
    for (let j = 7; j < 14 && !reef; j++)
      for (const a of [-2, 2])
        for (const b of [-2, 2]) B(a, j, b, j === 13 ? 128 : 11);
    if (!reef) {
      for (let a = -3; a < 4; a++)
        for (let b = -3; b < 4; b++)
          B(a, 14 - Math.max(Math.abs(a), Math.abs(b)), b, 129);
      B(0, 15, 0, 145);
    }
    B(0, 1, 1, reef ? 155 : 154);
    for (const x of [-2, 2]) B(x, 1, 1, 145);
    if (reef) {
      const { x, y, z } = secret;
      if (Math.abs(x - ox - 9) < 16 && Math.abs(z - oz - 9) < 16)
        features.push(secret);
      for (let a = -4; a <= 4; a++)
        for (let b = -4; b <= 4; b++)
          for (let j = 0; j <= 5; j++)
            put(
              x + a,
              y + j,
              z + b,
              !j || j === 5
                ? 20
                : Math.abs(a) === 4 || b === -4
                  ? j === 2
                    ? 131
                    : 133
                  : 35,
            );
      put(x, y + 1, z, 156);
      for (const i of [-2, 2]) put(x + i, y + 1, z, 145);
    }
  }
}
