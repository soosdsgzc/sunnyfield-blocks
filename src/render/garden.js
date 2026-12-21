import { crops } from "../data/garden.js";
export function gardenTile(c, r, id) {
  const i = Math.floor((id - 107) / 3),
    stage = (id - 107) % 3,
    fruit = crops[i].color;
  c.clearRect(0, 0, 16, 16);
  const green = "#388450",
    light = "#88ce45",
    gold = "#ffe477";
  const top = stage === 0 ? 8 : i === 0 ? 6 : 2;
  r(green, 7, top, 2, 16 - top);
  for (const s of [-1, 1]) {
    const x = s < 0 ? 1 : 9,
      y = top + 2 + (s < 0 ? 1 : 0);
    r(green, x, y, 6, 3);
    r(light, x, y - 1, 5, 2);
    r("#c3e858", x + 1, y - 1, 2, 1);
    if (stage) {
      r(green, x, 11, 6, 2);
      r(light, x + 1, 10, 5, 2);
    }
  }
  if (!stage) return;
  r(green, 7, top - 2, 2, 5);
  r(light, 8, top - 2, 2, 3);
  if (i === 0) {
    r(stage === 1 ? "#f8bd88" : fruit, 4, 10, 8, 5);
    r("#df642b", 5, 15, 6, 1);
    r("#ffda93", 5, 11, 3, 2);
    r("#de5f22", 9, 13, 3, 1);
  } else if (i === 1) {
    for (const [x, y] of [
      [2, 7],
      [10, 5],
      [7, 11],
    ]) {
      r(stage === 1 ? gold : "#c22d34", x, y, 4, 5);
      r(stage === 1 ? "#ffefaf" : fruit, x - 1, y + 1, 6, 3);
      r("#fff4c1", x, y + 1, 2, 1);
      r(green, x + 1, y - 1, 2, 2);
    }
  } else {
    for (const [x, y] of [
      [3, 5],
      [10, 3],
    ]) {
      r(stage === 1 ? "#bbe058" : fruit, x, y, 4, 8);
      r(gold, x + 1, y - 1, 2, 1);
      for (let j = 0; j < 3; j++) r("#fff3a3", x + 1, y + j * 2, 2, 1);
      r(green, x, y + 6, 4, 2);
      r(light, x, y + 4, 2, 3);
    }
  }
}
export function gardenIcon(c, item) {
  c.rotate(0.55);
  const r = (color, x, y, w, h) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  if (item.icon === "packet") {
    r("#aa6735", -20, -23, 40, 48);
    r("#f8da90", -17, -19, 34, 38);
    r("#62a661", -19, -19, 38, 9);
    r(item.color, -10, -3, 20, 17);
    r("#fff8dc", -6, 0, 6, 5);
    r("#497c35", -3, -8, 8, 7);
  } else if (item.icon === "bowl") {
    r("#5588aa", -23, 0, 46, 12);
    r("#8ccfe0", -17, 12, 34, 8);
    r("#fffce3", -24, -5, 48, 7);
    for (let j = 0; j < 5; j++)
      r(
        ["#679535", item.color, "#ed5844", "#78b455", "#ffb840"][j],
        -21 + j * 8,
        -11 - (j % 2) * 7,
        11,
        12,
      );
  } else if (item.id === 323) {
    r(item.color, -11, -11, 22, 19);
    r("#f27828", -7, 8, 14, 10);
    r("#ef7023", -4, 17, 8, 7);
    r("#ffcf77", -8, -7, 7, 8);
    r("#69b745", -4, -24, 8, 14);
    r("#438539", -12, -20, 23, 6);
  } else if (item.id === 325) {
    r(item.color, -13, -18, 26, 35);
    for (let i = -9; i < 10; i += 7)
      for (let j = -14; j <= 10; j += 7) r("#ffe884", i, j, 5, 4);
    r("#4f9d4f", -13, 9, 26, 12);
    r("#85c249", -16, -3, 9, 18);
  } else {
    r(item.color, -17, -10, 34, 25);
    r(item.color, -11, -16, 22, 36);
    r("#fff5cd", -10, -7, 7, 6);
    if (item.id === 324) {
      r("#438b4d", -10, -16, 20, 6);
      r("#6dac39", -3, -22, 6, 9);
    }
  }
}
