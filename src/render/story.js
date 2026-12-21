import { storySites } from "../world/isles.js";
export function drawStory(g, emit) {
  if (!g?.generation.coast) return;
  const t = g.elapsed,
    p = g.player.p;
  for (const [i, s] of storySites.entries()) {
    if (Math.hypot(p.x - s.x, p.z - s.z) > 46) continue;
    const swim = Math.sin(2 * t),
      a = {
        x: s.x + 0.5,
        z: s.z - 1.5,
        y: s.y + (i ? 3 + 0.28 * swim : 0),
        yaw: 0,
      };
    const B = (x, y, z, w, h, d, c) => emit(a, x, y, z, w, h, d, c);
    const fur = i ? "#32aeca" : "#bb6338",
      cream = "#fff1c2",
      dark = "#3b3036",
      gold = "#ffbd3f";
    if (i) {
      B(0, 0.4, 0, 3.4, 1.1, 2, fur);
      B(0, -0.19, 0.2, 2.8, 0.41, 1.77, cream);
      for (let j = 0; j < 7; j++)
        B(
          0.3 * Math.sin(t * 2 + j * 0.6),
          0.48,
          -1 - j * 0.48,
          0.31,
          0.3,
          0.64,
          j === 6 ? gold : fur,
        );
    } else {
      B(0, 1.75, -0.6, 2.25, 1.7, 3, fur);
      B(0, 2.89, 0.85, 2.46, 1.95, 1.74, fur);
      B(0, 2.28, 1.73, 1.57, 0.8, 0.6, cream);
      B(0, 2.52, 2, 0.53, 0.28, 0.27, dark);
      B(0, 1.99, 0.82, 2.54, 0.37, 1.94, "#176960");
    }
    const top = i ? 1 : 3.86;
    for (const side of [-1, 1]) {
      if (i)
        for (let n = 0; n < 4; n++) {
          B(
            side * (1.75 + 0.68 * n),
            0.4 + swim * n * 0.25,
            -n * 0.21,
            0.76,
            0.58 - n * 0.1,
            2.2 - 0.43 * n,
            n === 3 ? "#f5a67d" : fur,
          );
          B(
            side * (1.82 + 0.68 * n),
            0.52 + swim * n * 0.25,
            1 - n * 0.38,
            0.22,
            0.22,
            0.2,
            cream,
          );
        }
      else {
        for (const z of [-1.52, 0.42]) {
          B(side * 0.75, 0.63, z, 0.54, 1.24, 0.59, fur);
          B(side * 0.75, 0.18, z, 0.61, 0.36, 0.68, dark);
        }
        B(side * 1.36, 3.49, 1, 0.7, 0.54, 0.57, cream);
        B(side * 1.05, 4.13, 0.42, 0.24, 1.48, 0.24, gold);
        B(side * 1.5, 4.21, 0.42, 1.03, 0.24, 0.24, gold);
        B(side * 1.95, 4.5, 0.42, 0.25, 0.8, 0.25, gold);
      }
      const X = side * (i ? 0.94 : 0.71),
        Y = i ? 0.46 : 2.96,
        Z = i ? 1.05 : 1.75;
      B(X, Y, Z, 0.29, 0.43, 0.17, dark);
      B(X - 0.06, Y + 0.1, Z + 0.1, 0.106, 0.12, 0.05, "#fff");
      B(X * 1.22, Y - 0.33, Z, 0.4, 0.12, 0.12, "#ff9780");
    }
    for (let n = -1; n <= 1; n++)
      B(
        n * 0.32,
        top + 0.24 + 0.07 * swim,
        0,
        0.26,
        n ? 0.41 : 0.76,
        0.28,
        gold,
      );
    if (i)
      for (let j = 0; j < 9; j++) {
        const f = {
          x: s.x + Math.sin(t * 0.35 + j) * 8,
          z: s.z + Math.cos(t * 0.35 + j) * 8,
          y: s.y + 2 + (j % 5) + 0.3 * Math.sin(t + j),
          yaw: -t * 0.35 - j,
        };
        emit(f, 0, 0, 0, 0.68, 0.36, 0.26, j % 2 ? "#ff9b5e" : "#fff0ad");
        emit(f, -0.37, 0, 0, 0.22, 0.42, 0.09, "#fc7256");
      }
  }
}
