import { furniture } from "../data/home.js";
export function houseTile(c, r, t) {
  if (t === 116 || t === 117) {
    const [dark, base, edge] =
      t === 116
        ? ["#873d35", "#cd5940", "#ff9662"]
        : ["#274b64", "#32778a", "#64b1b5"];
    r(dark, 0, 0, 16, 16);
    for (let y = 0; y < 16; y += 4)
      for (let x = -(y % 8); x < 16; x += 8) {
        r(base, x, y, 7, 3);
        r(edge, x, y, 7, 1);
        r(edge, x + 1, y + 1, 1, 1);
      }
  } else if (t === 118 || t === 119) {
    c.clearRect(0, 0, 16, 16);
    r(t === 118 ? "#ff999660" : "#61d5ff66", 0, 0, 16, 16);
    for (const n of [0, 15]) {
      r("#ffe9a4", 0, n, 16, 1);
      r("#ffe9a4", n, 0, 1, 16);
    }
    for (let i = 0; i < 8; i++)
      for (const x of [7 - i, i + 8])
        for (const y of [i, 15 - i]) r("#fff5ce", x, y, 1, 1);
    r("#ffffffb0", 7, 6, 2, 4);
    r("#ffffffb0", 6, 7, 4, 2);
  } else if (t <= 122) {
    const [bg, fg, edge] = [
      ["#cfb082", "#fff0c8", "#fffbdf"],
      ["#2d927a", "#7bd3aa", "#b8ecc2"],
      ["#b55855", "#f5977e", "#ffbc95"],
    ][t - 120];
    r(bg, 0, 0, 16, 16);
    for (let y = 0; y < 16; y += 8)
      for (let x = -y / 2; x < 16; x += 8) {
        r(fg, x, y, 7, 7);
        r(edge, x, y, 7, 1);
        r(edge, x, y, 1, 6);
      }
  } else if (t === 123) {
    r("#b57945", 0, 0, 16, 16);
    for (let i = 0; i < 16; i += 4) {
      r("#e9aa66", 0, i, 16, 3);
      r("#ffcc81", i, i, 6, 1);
    }
  } else if (t === 124) {
    r("#248596", 0, 0, 16, 16);
    r("#52b9bd", 1, 1, 14, 14);
    for (let y of [4, 11])
      for (let x of [4, 11]) {
        r("#277782", x, y, 2, 2);
        r("#91dad4", x, y + 2, 2, 1);
      }
  } else if (t === 125) {
    r("#804939", 0, 0, 16, 16);
    for (let y of [7, 15])
      for (let x = 1; x < 15; x += 2) {
        const h = 4 + ((x + y) % 3);
        r(
          ["#fba955", "#f8e6b1", "#54bcab", "#e95c52", "#76acec"][(x + y) % 5],
          x,
          y - h,
          2,
          h,
        );
        r("#fff1ac", x, y - 2, 1, 1);
      }
  } else if (t === 126) {
    r("#db8630", 0, 0, 16, 16);
    r("#ffde68", 1, 2, 14, 12);
    r("#fff6bc", 2, 3, 12, 10);
    r("#ffcd59", 6, 6, 4, 4);
    r("#ffd655", 7, 4, 2, 8);
  } else if (t === 127) {
    r("#783e29", 0, 0, 16, 16);
    r("#c37641", 1, 1, 14, 14);
    for (let y of [2, 8])
      for (let x of [2, 8]) {
        r("#ffd286", x, y, 6, 6);
        r("#925030", x + 1, y + 1, 4, 4);
        r("#69a6a3", x + 1, y + 1, 3, 3);
      }
    r("#ffd54d", 12, 7, 3, 3);
  }
}
export function furnitureIcon(c, b, tiles) {
  const project = ([x, y, z]) => [
    32 + (x - z) * 27,
    26 + (x + z) * 14 - y * 24,
  ];
  const parts = [...furniture[b.shape]].sort(
    (a, b) => a[1] - b[1] || a[0] + a[2] - b[0] - b[2],
  );
  for (const [x, y, z, X, Y, Z, t] of parts) {
    for (const [p, q, s, shade] of [
      [[x, Y, Z], [X, Y, Z], [x, y, Z], 0.08],
      [[X, Y, Z], [X, Y, z], [X, y, Z], 0.26],
      [[x, Y, z], [X, Y, z], [x, Y, Z], 0],
    ]) {
      const [a, h] = project(p),
        [u, v] = project(q),
        [j, k] = project(s);
      c.save();
      c.transform((u - a) / 16, (v - h) / 16, (j - a) / 16, (k - h) / 16, a, h);
      c.drawImage(tiles[t], 0, 0, 16, 16);
      c.fillStyle = "rgba(52,40,29," + shade + ")";
      c.fillRect(0, 0, 16, 16);
      c.restore();
    }
  }
}
export function gearTile(r, t) {
  r(["#864739", "#287360", "#ba5726"][t - 49], 0, 0, 16, 16);
  r(["#bd7941", "#69ba69", "#ffbb50"][t - 49], 1, 1, 14, 14);
  for (const x of [2, 12]) for (const y of [2, 12]) r("#ffedaa", x, y, 2, 2);
  if (t === 50) {
    r("#225350", 3, 5, 10, 6);
    r("#ffefb4", 5, 6, 2, 3);
    r("#ffefb4", 9, 6, 2, 3);
  } else
    for (let i = 0; i < 4; i++) {
      r("#fff09e", 6 + i, 3 + i, 2, 2);
      r("#fff09e", 6 + i, 11 - i, 2, 2);
    }
}
