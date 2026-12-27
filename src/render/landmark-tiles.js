export function decorateTile(id, rect, base) {
  if (id === 92) {
    rect("#c64d3e", 0, 0, 16, 16);
    rect("#e75b48", 0, 0, 16, 12);
    for (const [x, y] of [
      [2, 3],
      [10, 9],
    ]) {
      rect("#ffdca5", x, y + 1, 4, 3);
      rect("#fff5d3", x + 1, y, 3, 3);
    }
  }
  if (id === 93) {
    rect("#ffe5b4", 0, 0, 16, 16);
    for (let x = 1; x < 16; x += 4) rect("#f2cc90", x, x % 3, 1, 12);
  }
  if ([94, 95, 97, 98, 99].includes(id)) {
    for (let k = 0; k < 2; k++)
      for (let j = -1; j < 2; j++) {
        const a = j * 8 + k * 4,
          b = k * 8;
        rect("#20344060", a, b, 8, 8);
        rect(base, a, b, 7, 7);
        rect("#ffffff45", a, b, 7, 1);
        rect("#ffffff30", a, b, 1, 6);
      }
  }
  if (id === 96) {
    rect("#583920", 0, 0, 16, 16);
    rect("#885029", 1, 1, 14, 14);
    rect("#694022", 2, 2, 12, 12);
    rect("#e69832", 3, 2, 10, 12);
    rect("#ffce65", 4, 3, 8, 10);
    rect("#ffecb4", 5, 4, 6, 7);
    for (const x of [2, 12]) rect("#693b1b", x, 1, 2, 14);
    for (const y of [2, 13]) rect("#9a5a21", 1, y, 14, 1);
    rect("#fff0bd", 6, 5, 3, 5);
    return;
  }
  if (id === 100 || (id >= 101 && id <= 105)) {
    const c = {
      96: "#ffbc39",
      100: "#b989ff",
      101: "#97846d",
      102: "#57e6a1",
      103: "#f0ab51",
      104: "#6dddfa",
      105: "#cf91fa",
    }[id];
    rect("#364765", 0, 0, 16, 16);
    rect(c, 1, 1, 14, 14);
    rect("#34435c", 2, 2, 12, 12);
    for (let y = -5; y <= 5; y++)
      rect(
        c,
        7 - Math.floor((5 - Math.abs(y)) * 0.8),
        7 + y,
        2 + 2 * Math.floor((5 - Math.abs(y)) * 0.8),
        1,
      );
    if (id === 103) {
      rect("#6c4537", 6, 6, 4, 5);
      rect("#6c4537", 7, 10, 2, 3);
    } else if (id >= 104) {
      const y = id === 104 ? 6 : 10;
      for (let i = 0; i < 4; i++)
        rect("#243754", 7 - i, y + (id === 104 ? i : -i), 2 + i * 2, 1);
    } else if (id !== 101) {
      rect("#fffbd0", 7, 4, 2, 8);
      rect("#fffbd0", 5, 7, 6, 2);
    }
  }
}
