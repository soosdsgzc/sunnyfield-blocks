import { gearTile } from "./home-tiles.js";
import { houseTile, furnitureIcon } from "./home-tiles.js";
import { furniture } from "../data/home.js";
import { gardenTile, gardenIcon } from "./garden.js";
import { decorateTile } from "./landmark-tiles.js";
import { LEAF_TILES, paintFoliage, softenDistantHoles } from "./foliage.js";
export { atlasMaterial, patchAtlas } from "./materials.js";
import * as THREE from "three";
import { BLOCKS, ITEMS, hash } from "../data/index.js";
export function makeAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const tiles = [];
  for (let id = 0; id < 128; id++) {
    const t = document.createElement("canvas");
    t.width = t.height = 16;
    const c = t.getContext("2d"),
      base = BLOCKS[id]?.color || "#b7794a";
    c.fillStyle = base;
    c.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const h = hash(x, y, id + 201);
        c.fillStyle =
          h > 0.55
            ? `rgba(255,249,215,${0.03 + (h - 0.55) * 0.2})`
            : `rgba(53,74,75,${0.025 + (0.55 - h) * 0.18})`;
        c.fillRect(x, y, 1, 1);
      }
    const rect = (color, x, y, w, h) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    if (id === 0) c.clearRect(0, 0, 16, 16);
    if (id === 1) {
      rect("#b7794a", 0, 0, 16, 16);
      for (let x = 0; x < 16; x++) {
        rect(
          x % 3 ? "#71ba60" : "#a0cc68",
          x,
          0,
          1,
          3 + Math.floor(hash(x, 1) * 3),
        );
      }
      for (let i = 0; i < 14; i++)
        rect("#c48b58", (i * 7) % 16, 6 + ((i * 3) % 10), 2, 1);
    }
    if (id === 45) {
      rect("#71ba60", 0, 0, 16, 16);
      for (let i = 0; i < 29; i++) {
        const x = Math.floor(hash(i, 1) * 16),
          y = Math.floor(hash(i, 2) * 16);
        rect(i % 3 ? "#7dc469" : "#99ce70", x, y, 1, i % 4 ? 1 : 2);
      }
    }
    if ([3, 4, 8, 15, 16, 17, 20].includes(id)) {
      if (id !== 20) {
        rect(id === 8 ? "#596970" : "#9fa8b0", 0, 0, 16, 16);
        for (let i = 0; i < 25; i++)
          rect(
            i % 2 ? "#adb6b5" : "#919e9f",
            Math.floor(hash(i, id) * 16),
            Math.floor(hash(i, id + 2) * 16),
            2,
            1,
          );
      }
      c.strokeStyle = id === 8 ? "#46565e" : "#859493";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(1, 5);
      c.lineTo(5, 5);
      c.lineTo(7, 8);
      c.lineTo(10, 8);
      c.moveTo(11, 1);
      c.lineTo(11, 3);
      c.lineTo(14, 5);
      c.stroke();
      if (id >= 15 && id <= 17)
        for (const [x, y] of [
          [3, 2],
          [10, 4],
          [6, 10],
          [12, 12],
        ]) {
          rect(BLOCKS[id].color, x, y, 3, 3);
          rect(
            id === 17 ? "#c0fff0" : id === 16 ? "#e7c1a0" : "#7a8581",
            x,
            y,
            2,
            1,
          );
        }
    }
    if ([9, 10].includes(id)) {
      for (let x = 0; x < 16; x += 3) {
        rect(id === 9 ? "#a97443" : "#cec9ad", x, 0, 1, 16);
        rect(id === 9 ? "#e0ad6a" : "#fff4d7", x + 1, 0, 1, 16);
      }
      for (let i = 0; i < 6; i++)
        rect(
          id === 9 ? "#996e44" : "#66736b",
          (i * 7) % 13,
          (i * 5) % 15,
          3,
          1,
        );
    }
    if ([46, 47].includes(id)) {
      rect(id === 46 ? "#e5b975" : "#eed9a5", 0, 0, 16, 16);
      for (let r = 1; r < 8; r += 2) {
        c.strokeStyle = id === 46 ? "#ba8a52" : "#c8b784";
        c.strokeRect(r + 0.5, r + 0.5, 15 - 2 * r, 15 - 2 * r);
      }
      rect("#b58b59", 7, 7, 2, 2);
    }
    if ([11, 12, 26, 30, 32, 48].includes(id)) {
      rect(id === 12 ? "#ead5a0" : "#d49a54", 0, 0, 16, 16);
      for (let y = 0; y < 16; y += 4) {
        rect("#b58156", 0, y, 16, 1);
        for (let i = 0; i < 5; i++) {
          const x = Math.floor(hash(y, i + 89, 82) * 15);
          rect(
            i % 2 ? "#9850232d" : "#fff1b738",
            x,
            y + 2 + (i % 2),
            2 + (i % 3),
            1,
          );
        }
        rect("#e4b778", 1, y + 1, 13, 1);
        rect("#b98751", ((y / 4) % 2) * 8, y, 1, 4);
      }
      if (id === 26) {
        rect("#8e693e", 2, 2, 12, 11);
        rect("#c99b60", 3, 3, 10, 4);
        rect("#e3b97b", 3, 8, 10, 4);
        rect("#f2b849", 11, 8, 2, 2);
      }
      if (id === 32) {
        rect("#8e693e", 0, 4, 16, 2);
        rect("#f2b849", 7, 5, 3, 5);
        rect("#fff4d7", 7, 5, 2, 1);
      }
      if (id === 48) {
        c.strokeStyle = "#805d39";
        c.lineWidth = 1;
        for (let a = 3; a < 16; a += 5) {
          c.beginPath();
          c.moveTo(a, 0);
          c.lineTo(a, 16);
          c.moveTo(0, a);
          c.lineTo(16, a);
          c.stroke();
        }
      }
    }
    if (LEAF_TILES.has(id)) paintFoliage(c, id);
    if (id === 18) {
      c.clearRect(0, 0, 16, 16);
      rect("rgba(182,225,219,.28)", 0, 0, 16, 16);
      c.strokeStyle = "#b1dcd7";
      c.strokeRect(0.5, 0.5, 15, 15);
      rect("#eef9dc", 2, 3, 1, 6);
      rect("#eef9dc", 3, 2, 3, 1);
      rect("#d1efe2", 12, 11, 1, 2);
    }
    if (id === 19 || id === 20 || id === 21) {
      const base = id === 19 ? "#d18c70" : id === 20 ? "#a4b6b2" : "#e6cd92";
      rect(base, 0, 0, 16, 16);
      for (let y = 0; y < 16; y += 5) {
        rect(id === 19 ? "#a46f5e" : "#829995", 0, y, 16, 1);
        rect(id === 19 ? "#ebae89" : "#c9d6c7", 0, y + 1, 16, 1);
        for (let x = (y % 2) * 4; x < 16; x += 8)
          rect(id === 19 ? "#a46f5e" : "#829995", x, y, 1, 5);
      }
    }
    if (id >= 22 && id <= 25) {
      for (let y = 0; y < 16; y += 2)
        for (let x = y % 4; x < 16; x += 2)
          rect("rgba(255,255,235,.13)", x, y, 1, 1);
    }
    if (id === 31) {
      rect("#919f9c", 0, 0, 16, 16);
      rect("#c0c9ba", 1, 1, 14, 2);
      rect("#596e6e", 3, 4, 10, 5);
      rect("#354a4b", 4, 5, 8, 3);
      rect("#596e6e", 3, 11, 10, 3);
      rect("#edb563", 5, 12, 6, 1);
    }
    if (id === 33 || id === 44) {
      rect("#ed816a", 0, 0, 16, 16);
      rect("#fff4d7", 0, 0, 16, 5);
      rect("#ef9e7e", 2, 6, 12, 1);
      rect("#b86856", 0, 14, 16, 2);
    }
    if (id === 34) {
      rect("#b78651", 0, 0, 16, 16);
      rect("#f2b849", 0, 0, 16, 5);
      rect("#fff4d7", 2, 0, 10, 3);
    }
    if (id === 35) {
      rect("#249cbe", 0, 0, 16, 16);
    }
    if ([36, 37, 38, 39, 41, 42].includes(id)) {
      c.clearRect(0, 0, 16, 16);
      if (id === 36 || id === 37) {
        rect("#568e54", 7, 7, 2, 9);
        rect("#71ba60", 3, 10, 4, 2);
        rect("#a1cc71", 9, 8, 4, 2);
        const col = BLOCKS[id].color;
        rect(col, 4, 2, 8, 7);
        rect(col, 2, 4, 12, 3);
        rect("#fff4d7", 6, 4, 4, 3);
      } else if (id === 38 || id === 39) {
        rect("#b78651", 7, 8, 2, 8);
        rect(BLOCKS[id].color, 3, 3, 10, 8);
        rect("#b0cd78", 5, 1, 6, 3);
        rect("#88b75b", 1, 6, 14, 3);
      } else
        for (let x = 3; x < 15; x += 4) {
          rect(id === 42 ? "#c6ab54" : "#83ad52", x, 4, 1, 12);
          for (let y = 2; y < 11; y += 3) {
            rect(id === 42 ? "#e8c86e" : "#9bc45c", x - 1, y, 3, 2);
            rect("#fff0aa", x, y, 1, 1);
          }
        }
    }
    if (id === 52) {
      rect("#94704d", 0, 0, 16, 16);
      for (let x = 1; x < 16; x += 4) {
        rect("#6f5a41", x, 0, 1, 16);
        rect("#b38a58", x + 1, 0, 1, 16);
      }
    }
    if (id >= 54 && id <= 62) {
      c.clearRect(0, 0, 16, 16);
      c.strokeStyle = "rgba(49,62,48,.85)";
      c.lineWidth = 1;
      for (let branch = 0; branch <= id - 54; branch++) {
        let x = 8,
          y = 8;
        c.beginPath();
        c.moveTo(x + 0.5, y + 0.5);
        const angle = branch * 2.4;
        for (let step = 0; step < 3 + Math.floor((id - 54) / 2); step++) {
          x += Math.cos(angle) * 1.7 + (hash(branch, step) - 0.5) * 2;
          y += Math.sin(angle) * 1.7 + (hash(branch, step + 9) - 0.5) * 2;
          c.lineTo(Math.round(x) + 0.5, Math.round(y) + 0.5);
        }
        c.stroke();
      }
    }
    if (id === 64) {
      rect("#eef3ed", 0, 0, 16, 16);
      for (const [x, y] of [
        [1, 4],
        [8, 2],
        [11, 10],
        [4, 12],
      ])
        rect("#cadde5", x, y, 4, 2);
    }
    if (id === 65) {
      rect("#78a46a", 0, 0, 16, 16);
      for (let x = 1; x < 16; x += 5) {
        rect("#527f58", x, 0, 2, 16);
        rect("#a4c17a", x + 2, 0, 1, 16);
      }
      rect("#e6d99b", 4, 5, 1, 2);
      rect("#e6d99b", 12, 11, 1, 2);
    }
    if (id === 66) {
      rect("#7ea56d", 0, 0, 16, 16);
      rect("#a6bd7b", 2, 2, 12, 12);
      rect("#668b59", 5, 5, 6, 6);
    }
    if (id === 67) {
      c.clearRect(0, 0, 16, 16);
      rect("#a78e61", 7, 6, 2, 10);
      rect("#c0a576", 3, 8, 5, 2);
      rect("#b5996c", 10, 4, 2, 8);
      rect("#cbb281", 4, 3, 2, 7);
    }
    if (id === 68) {
      c.clearRect(0, 0, 16, 16);
      rect("#497e4a", 7, 0, 2, 16);
      for (let y = 1; y < 16; y += 5) {
        rect("#6ea25b", 3, y, 5, 3);
        rect("#88b66b", 9, y + 2, 5, 3);
      }
    }
    if (id === 69) {
      rect("#98ad5d", 0, 0, 16, 16);
      rect("#bcd07c", 2, 0, 4, 16);
      rect("#718b47", 12, 0, 2, 16);
      rect("#4e7140", 0, 3, 16, 2);
      rect("#d4df98", 0, 5, 16, 1);
    }
    if (id === 70) {
      c.clearRect(0, 0, 16, 16);
      for (let y = 1; y < 16; y += 5) {
        rect("#bc8c57", 0, y, 16, 3);
        rect("#dfb477", 1, y, 14, 1);
      }
      rect("#a6b8b4", 2, 0, 2, 16);
      rect("#e5ece0", 3, 0, 1, 16);
      rect("#a6b8b4", 12, 0, 2, 16);
      rect("#e5ece0", 13, 0, 1, 16);
    }
    if (id === 81) {
      c.clearRect(0, 0, 16, 16);
      for (const [x, y] of [
        [3, 7],
        [11, 5],
        [7, 2],
      ]) {
        rect("#7871c3", x, y + 2, 1, 16 - y);
        rect("#b176eb", x - 2, y + 1, 5, 4);
        rect("#e8a9ff", x - 1, y, 3, 4);
        rect("#fff3d8", x, y + 1, 1, 2);
      }
      rect("#738ad7", 4, 12, 4, 2);
      rect("#95b9d5", 8, 10, 4, 2);
    }
    if (id === 82 || id === 83) {
      const crystal = id === 83;
      rect(crystal ? "#438ba7" : "#786695", 0, 0, 16, 16);
      for (let row = 0; row < 4; row++) {
        const y = row * 4;
        rect(crystal ? "#69c7d6" : "#9382af", row % 2 ? 1 : 6, y, 9, 3);
        rect(crystal ? "#b7fff0" : "#ac9bc4", row % 2 ? 1 : 6, y, 6, 1);
        rect(crystal ? "#307799" : "#645681", row % 2 ? 10 : 0, y + 2, 5, 2);
      }
      if (crystal)
        for (let x = 2; x < 15; x += 5) rect("#92e5e6", x, (x * 7) % 10, 1, 6);
    }
    if (id === 71) {
      c.clearRect(0, 0, 16, 16);
      rect("#5ab8c8", 5, 5, 6, 11);
      rect("#97e8df", 6, 1, 4, 12);
      rect("#e2fff0", 7, 2, 2, 8);
      rect("#76b5d7", 1, 10, 4, 6);
      rect("#c5eef1", 11, 7, 3, 9);
    }
    if (id === 72) {
      c.clearRect(0, 0, 16, 16);
      rect("#b3d9c3", 7, 8, 3, 8);
      rect("#ddb765", 2, 5, 12, 5);
      rect("#ffe6a0", 4, 3, 8, 4);
      rect("#fff7d0", 5, 4, 3, 2);
    }
    if (id === 75 || id === 76) {
      rect(id === 75 ? "#a57b53" : "#8b7456", 0, 0, 16, 16);
      for (let x = 1; x < 16; x += 4) {
        rect(id === 75 ? "#c69b67" : "#aa9170", x, 0, 2, 16);
        rect("#705e45", x + 2, 0, 1, 16);
      }
      rect("#654f3b", 4, 6, 4, 3);
    }
    if (id >= 84 && id <= 88) {
      rect(
        ["#928b71", "#c28c5a", "#587774", "#788eaa", "#5f557d"][id - 84],
        0,
        0,
        16,
        16,
      );
      for (const [x, y] of [
        [2, 3],
        [9, 8],
        [5, 12],
        [11, 1],
      ]) {
        rect("#465461", x - 1, y + 1, 5, 3);
        rect(base, x, y, 4, 3);
        rect("#fffbd1", x, y, 2, 1);
        rect(base, x + 1, y - 1, 2, 1);
      }
    }
    if (id === 89) {
      rect("#8a9c40", 0, 0, 16, 16);
      for (let j = 0; j < 4; j++) {
        rect("#bad455", j * 4, (j % 2) * 3, 3, 11);
        c.clearRect(j * 4, 12 + (j % 2), 1, 4);
      }
    }
    if (id === 90) {
      rect("#39775b", 0, 0, 16, 16);
      for (let j = 0; j < 14; j++)
        rect(j % 2 ? "#509868" : "#71aa58", (j * 7) % 15, (j * 3) % 14, 4, 2);
    }
    if (id === 91) {
      c.clearRect(0, 0, 16, 16);
      rect("#519488", 7, 7, 2, 9);
      rect("#80cbef", 3, 3, 10, 4);
      rect("#b9eeff", 6, 0, 4, 10);
      rect("#ffe875", 6, 3, 4, 4);
    }
    if (id === 106) {
      rect("#dd842d", 0, 0, 16, 16);
      rect("#ffbb38", 0, 0, 15, 15);
      rect("#ffd86a", 0, 0, 15, 3);
      rect("#f9aa34", 4, 6, 11, 7);
    }
    if (id >= 92 && id <= 105) decorateTile(id, rect, base);
    if (id >= 107 && id <= 115) gardenTile(c, rect, id);
    if (id >= 49 && id <= 51) gearTile(rect, id);
    if (id >= 116) houseTile(c, rect, id);
    const ox = (id % 16) * 32 + 8,
      oy = Math.floor(id / 16) * 32 + 8;
    // Eight-pixel gutters keep every mip level inside its own tile.
    ctx.drawImage(t, ox, oy);
    ctx.drawImage(t, 0, 0, 16, 1, ox, oy - 8, 16, 8);
    ctx.drawImage(t, 0, 15, 16, 1, ox, oy + 16, 16, 8);
    ctx.drawImage(t, 0, 0, 1, 16, ox - 8, oy, 8, 16);
    ctx.drawImage(t, 15, 0, 1, 16, ox + 16, oy, 8, 16);
    for (const [sx, sy, dx, dy] of [
      [0, 0, -8, -8],
      [15, 0, 16, -8],
      [0, 15, -8, 16],
      [15, 15, 16, 16],
    ])
      ctx.drawImage(t, sx, sy, 1, 1, ox + dx, oy + dy, 8, 8);
    tiles.push(t);
  }
  return {
    canvas,
    tiles,
    texture: chain(canvas, true),
    relief: chain(reliefAtlas(canvas), false),
    range: { value: 20 },
  };
}
function chain(canvas, color) {
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  // Author the mip chain tile-by-tile: no neighboring colors bleed into leaves or glass.
  texture.mipmaps = [canvas];
  for (let level = 1; level <= 5; level++) {
    const mip = document.createElement("canvas");
    mip.width = 512 >> level;
    mip.height = 256 >> level;
    const m = mip.getContext("2d", { willReadFrequently: true });
    m.imageSmoothingEnabled = true;
    m.imageSmoothingQuality = "high";
    const cell = 32 >> level;
    for (let id = 0; id < 128; id++)
      m.drawImage(
        canvas,
        (id % 16) * 32,
        Math.floor(id / 16) * 32,
        32,
        32,
        (id % 16) * cell,
        Math.floor(id / 16) * cell,
        cell,
        cell,
      );
    if (color) softenDistantHoles(m, cell, level);
    texture.mipmaps.push(mip);
  }
  texture.generateMipmaps = false; // The complete, isolated chain above is uploaded as-is.
  texture.needsUpdate = true;
  return texture;
}
export function iconFactory(atlas) {
  const cache = new Map();
  return (id) => {
    if (cache.has(id)) return cache.get(id);
    const item = ITEMS[id];
    if (!item) return "";
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const c = canvas.getContext("2d");
    c.imageSmoothingEnabled = false;
    const block = BLOCKS[id];
    if (block && Object.hasOwn(furniture, block.shape))
      furnitureIcon(c, block, atlas.tiles);
    else if (block && !block.shape) {
      const draw = (tile, m, shade = 0) => {
        c.save();
        c.transform(...m);
        c.drawImage(atlas.tiles[tile], 0, 0, 16, 16, 0, 0, 16, 16);
        if (shade) {
          c.fillStyle = `rgba(33,57,48,${shade})`;
          c.fillRect(0, 0, 16, 16);
        }
        c.restore();
      };
      draw(block.tile, [1.5, 0.8, 0, 1.65, 8, 19], 0.1);
      draw(block.tile, [1.5, -0.8, 0, 1.65, 32, 32], 0.25);
      draw(block.top, [1.5, 0.8, -1.5, 0.8, 32, 6]);
    } else if (block) {
      c.drawImage(atlas.tiles[block.tile], 12, 8, 40, 48);
    } else {
      c.save();
      c.translate(32, 32);
      c.rotate(-0.55);
      c.fillStyle = item.color;
      if (item.tool && item.tool !== "shears") {
        c.fillStyle = "#a67b4b";
        c.fillRect(-3, -12, 7, 39);
        c.fillStyle = item.color;
        if (item.tool === "bow") {
          c.fillRect(10, -22, 2, 47);
          for (let i = -4; i <= 4; i++)
            c.fillRect(-15 + 1.4 * i * i, 5 * i - 2, 7, 6);
          c.fillStyle = "#ffcb47";
          c.fillRect(-19, -4, 37, 7);
        }
        if (item.tool === "sword") {
          c.fillRect(-5, -26, 10, 31);
          c.fillStyle = "#fff4d7";
          c.fillRect(-3, -23, 3, 24);
          c.fillStyle = "#806044";
          c.fillRect(-13, 3, 26, 5);
          c.fillStyle = "#f2b849";
          c.fillRect(-4, 20, 9, 7);
        }
        if (item.tool === "pick") {
          c.fillRect(-19, -20, 35, 8);
          c.fillRect(-22, -16, 8, 10);
          c.fillRect(12, -16, 8, 8);
        }
        if (item.tool === "axe") {
          c.fillRect(-18, -21, 18, 23);
          c.fillRect(-10, -25, 11, 8);
        }
        if (item.tool === "shovel") {
          c.fillRect(-9, -23, 18, 20);
          c.fillRect(-6, -27, 12, 6);
        }
        if (item.tool === "hoe") {
          c.fillRect(-18, -21, 24, 7);
          c.fillRect(-20, -19, 7, 12);
        }
      } else if (item.equipSlot) {
        c.rotate(0.55);
        c.fillStyle = item.color;
        switch (item.equipSlot) {
          case "head":
            c.fillRect(-21, -19, 42, 26);
            c.fillRect(-21, 7, 10, 11);
            c.fillRect(11, 7, 10, 11);
            c.fillStyle = "#fff4d7";
            c.fillRect(-15, -15, 30, 5);
            break;
          case "body":
            c.fillRect(-16, -15, 32, 39);
            c.fillRect(-25, -19, 17, 18);
            c.fillRect(8, -19, 17, 18);
            c.fillStyle = "#fff4d7";
            c.fillRect(-9, -15, 18, 6);
            c.fillRect(-3, 7, 6, 6);
            break;
          case "feet":
            c.fillRect(-22, -20, 17, 38);
            c.fillRect(5, -20, 17, 38);
            c.fillRect(-25, 12, 20, 10);
            c.fillRect(2, 12, 20, 10);
            break;
          case "offhand":
            c.beginPath();
            c.moveTo(-21, -23);
            c.lineTo(21, -23);
            c.lineTo(19, 11);
            c.lineTo(0, 26);
            c.lineTo(-19, 11);
            c.closePath();
            c.fill();
            c.fillStyle = "#fff4d7";
            c.fillRect(-4, -17, 8, 35);
            c.fillRect(-15, -3, 30, 7);
            break;
          case "cape":
            c.fillRect(-16, -22, 32, 43);
            c.fillRect(-22, 12, 44, 12);
            c.fillStyle = "#f2b849";
            c.fillRect(-3, -5, 6, 22);
            c.fillRect(-11, 3, 22, 6);
            break;
        }
      } else if (["packet", "produce", "bowl"].includes(item.icon)) {
        gardenIcon(c, item);
      } else if (item.icon === "star") {
        c.rotate(0.55);
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 11 : 25,
            a = (i * Math.PI) / 5 - Math.PI / 2;
          c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.closePath();
        c.fill();
        c.fillStyle = "#fff4d7";
        c.fillRect(-4, -7, 8, 14);
      } else if (item.icon === "stick") c.fillRect(-4, -24, 8, 48);
      else if (item.icon === "gem") {
        c.beginPath();
        c.moveTo(0, -23);
        c.lineTo(18, -5);
        c.lineTo(8, 21);
        c.lineTo(-10, 18);
        c.lineTo(-19, -6);
        c.closePath();
        c.fill();
        c.fillStyle = "#d0ffed";
        c.fillRect(-6, -12, 6, 9);
      } else if (item.icon === "bucket") {
        c.fillRect(-18, -18, 36, 37);
        c.fillStyle = id === 112 ? "#49bfd0" : "#617b79";
        c.fillRect(-13, -14, 26, 9);
        c.fillStyle = "#e0eade";
        c.fillRect(-18, -18, 4, 33);
      } else if (item.icon === "seeds" || item.icon === "wheat") {
        c.fillStyle = "#b89c4e";
        c.fillRect(-2, -20, 3, 42);
        c.fillStyle = item.color;
        for (let y = -20; y < 15; y += 9) {
          c.fillRect(-11, y, 10, 6);
          c.fillRect(1, y + 3, 10, 6);
        }
      } else if (item.icon === "shears") {
        c.strokeStyle = item.color;
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(-13, 20);
        c.lineTo(13, -22);
        c.moveTo(13, 20);
        c.lineTo(-13, -22);
        c.stroke();
      } else {
        c.fillRect(-18, -13, 36, 29);
        c.fillRect(-12, -19, 24, 6);
        c.fillStyle = "rgba(255,248,214,.35)";
        c.fillRect(-12, -11, 23, 5);
        if (id === 111) {
          c.fillStyle = "#5a9958";
          c.fillRect(1, -24, 14, 6);
        }
      }
      c.restore();
    }
    const url = canvas.toDataURL();
    cache.set(id, url);
    return url;
  };
}

// Read once. Clamp Sobel neighbours inside the source tile, then extend each
// edge normal into its gutter. Never sample the adjacent block at a seam.
function reliefAtlas(canvas) {
  // Atlas indices differ from block IDs (e.g. the wild shrub uses 67).
  // Transparent panes, water, leaves, grasses and sprouts stay flat by default.
  const strength = new Float32Array(128);
  for (const id of [
    3, 4, 8, 15, 16, 17, 19, 20, 21, 31, 82, 84, 85, 86, 87, 88, 94, 95, 97, 99,
    106, 116, 117, 120, 121, 122,
  ])
    strength[id] = 1;
  for (const id of [
    9, 10, 11, 12, 26, 27, 30, 32, 46, 47, 48, 52, 75, 76, 98, 123, 125, 127,
  ])
    strength[id] = 0.85;
  for (const id of [1, 2, 5, 6, 7, 40, 45, 64, 90]) strength[id] = 0.35;
  const normal = canvas.cloneNode(),
    ctx = normal.getContext("2d"),
    im = ctx.createImageData(512, 256);
  const src = canvas
    .getContext("2d", { willReadFrequently: true })
    .getImageData(0, 0, 512, 256).data;
  const clamp = (n) => Math.max(0, Math.min(15, n));
  strength.forEach((gain, id) => {
    const offset = (id % 16) * 32 + Math.floor(id / 16) * 32 * 512;
    function H(x, y) {
      const i = (offset + 8 + clamp(x) + (8 + clamp(y)) * 512) * 4;
      return (src[i] * 0.21 + src[i + 1] * 0.72 + src[i + 2] * 0.07) / 255;
    }
    for (let j = 0; j < 32; j++)
      for (let i = 0; i < 32; i++) {
        const x = clamp(i - 8),
          y = clamp(j - 8),
          k = 4 * (offset + j * 512 + i);
        let u = 0,
          v = 0;
        if (gain)
          for (let r = -1; r <= 1; r++) {
            const w = (r === 0 ? 2 : 1) * gain * 0.58;
            u += w * (H(x - 1, y + r) - H(x + 1, y + r));
            v += w * (H(x + r, y + 1) - H(x + r, y - 1));
          }
        const a = 127 / Math.hypot(u, v, 1);
        im.data[k] = 128 + a * u;
        im.data[k + 1] = 128 + a * v;
        im.data[k + 2] = 128 + a;
        im.data[k + 3] = 255;
      }
  });
  ctx.putImageData(im, 0, 0);
  return normal;
}
