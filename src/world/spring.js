import { noise, hash } from "./noise.js";
import { smooth } from "./biomes.js";

// The spring sits between settlement and cavern grids. All columns, including
// the mesher's halo, are pure functions of world coordinates and the seed.
export function spring(ox, oz, seed, put, column, features) {
  const X = -45,
    Z = 141;
  if (Math.abs(ox + 9 - X) > 42 || Math.abs(oz + 9 - Z) > 42) return;
  features.push({
    id: "spring:-45,141",
    type: "spring",
    name: "云糖涧",
    x: X,
    y: 74,
    z: Z,
    radius: 26,
  });
  for (let x = ox; x < ox + 18; x++)
    for (let z = oz; z < oz + 18; z++) {
      const i = x - X,
        j = z - Z,
        n = noise(x / 5, z / 5, seed + 107),
        k = hash(x, z, seed + 178);
      const r = Math.hypot(i, j * 0.94);
      if (r > 32) continue;
      const centre = 1.8 * Math.sin(j * 0.24),
        w = Math.abs(i - centre);
      const shore = Math.hypot((i - centre) * 0.84, (j - 2) * 0.62);
      const base = column(x, z).height,
        fade = smooth(19, 32, r);
      const hill = (1 - smooth(-6, 15, j)) * (10 + 7 * n);
      const cliff = smooth(5, 13, w + 1.8 * n);
      let h = 74 + hill * Math.max(cliff, 1 - smooth(-11, -8, j)) + n * 2;
      h = Math.min(
        h,
        71 + Math.max(0, shore - 4) * 1.44 + Math.max(0, w - 8) * 1.4,
      );
      const bank = Math.abs(i + 1);
      if (j <= -10 && j >= -17 && bank < 8)
        h = bank <= 2 ? 86 : 88 + 3 * n - 0.48 * (bank - 3);
      if (j === -9 && bank >= 3 && bank <= 8)
        h = 79 + 8 * n - (bank - 3) * 0.75 + k * 2;
      if (j === -8 && bank >= 3 && bank <= 7) h = 75 + 5 * n + k * 3;
      if (j === -7 && bank > 3 && bank <= 7) h = 74 + 4 * n + k * 2;
      h = Math.round(h * (1 - fade) + base * fade);
      const ledge = Math.abs(j + 9) < 3 && w < 6;
      const falls = j === -9 && Math.abs(i + 1) <= 2;
      const pool = shore <= 7.9;
      if (pool) h = 71 + Math.floor(shore * 0.37);
      if (falls) h = 72;
      for (let y = 62; y <= Math.max(102, base + 8); y++) {
        let block =
          y > h
            ? y <= 74 && pool
              ? 35
              : y <= 69
                ? 35
                : 0
            : y === h
              ? pool
                ? 5
                : 1
              : y === h - 1
                ? 2
                : y % 5 === 0
                  ? 4
                  : 3;
        if (ledge && y < h && y > 73)
          block =
            y === h - 1 ? 2 : noise(x / 3, y / 2, seed + z) > 0.63 ? 4 : 3;
        if (j === -9 && bank > 2 && bank <= 6 && y > h && y <= 87 && k > 0.6)
          block = 48;
        if (j === -8 && bank <= 2 && y > h && y <= 74) block = 35;
        if (falls && y > 72 && y <= 87) block = 35;
        if (j <= -10 && j >= -16 && Math.abs(i + 1) <= 2 && y === 87)
          block = 35;
        if (j <= -10 && j >= -16 && Math.abs(i + 1) <= 3 && y >= 75 && y <= 78)
          block = y === 75 && k > 0.82 ? 51 : 0;
        if (j === -16 && y === 77 && Math.abs(i + 1) === 2) block = 60;
        // The bridge has a shallow, stepped stone arch and grass coping.
        if (j >= 3 && j <= 5 && Math.abs(i) <= 12) {
          const depth = Math.max(0, Math.abs(i + 1) - 3);
          const crown = 80 - Math.floor(Math.abs(i + 1) / 6);
          if (
            y >= crown - 1 - Math.floor(depth * depth * 0.11) &&
            y <= crown &&
            y > h
          )
            block = y === crown ? 1 : k > 0.78 ? 4 : 3;
          if (y === crown + 1 && y > h && j !== 4 && k > 0.78)
            block = k > 0.9 ? 36 : 37;
        }
        if (
          j === 6 &&
          Math.abs(i) <= 9 &&
          k > 0.68 &&
          y > h &&
          y >= 79 - Math.floor(k * 3) &&
          y <= 79 - Math.floor(Math.abs(i + 1) / 6) &&
          block === 0
        )
          block = 48;
        if (
          y === h + 1 &&
          block === 0 &&
          !ledge &&
          h > 74 &&
          k > 0.92 &&
          r < 28 &&
          Math.abs(j - 4) > 2
        )
          block = k > 0.97 ? 36 : 37;
        put(x, y, z, block);
      }
    }
}
