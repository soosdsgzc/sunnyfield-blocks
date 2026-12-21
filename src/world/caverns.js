import { hash } from "./noise.js";
import { noise3, smooth } from "./biomes.js";
import { surfaceHeight, towns } from "./regions.js";

// All connected runs share their floor at the lattice crossings. The noise
// displaces their center lines between crossings, without sealing the passages.
const floors = [4, 34, 55, 80, 98];
export const strata = [
  {
    name: "萤晶回廊 · 蜜光浅洞",
    fog: "#ac957b",
    sky: "#ffda99",
    tint: "#ffe6b2",
  },
  {
    name: "萤晶回廊 · 镜蓝水窟",
    fog: "#447b96",
    sky: "#8be5f3",
    tint: "#b3e9ff",
  },
  {
    name: "萤晶回廊 · 紫星深渊",
    fog: "#705491",
    sky: "#cba7fb",
    tint: "#eed3ff",
  },
];
export const band = (depth) => (depth >= 60 ? 2 : depth >= 30 ? 1 : 0);

export function approaches(cx, cz, seed, map) {
  const out = [],
    x0 = cx * 16 - 1,
    z0 = cz * 16 - 1;
  for (
    let j = Math.ceil((z0 + 96 - 12) / 192);
    j <= Math.floor((z0 + 17 + 96 + 12) / 192);
    j++
  )
    for (
      let i = Math.ceil((x0 - 92) / 192);
      i <= Math.floor((x0 + 17 + 96) / 192);
      i++
    ) {
      const center = i * 192,
        z = j * 192 - 96;
      const width = surfaceHeight(center + 32, z, seed, map) > 85 ? 80 : 32;
      const x = center + width;
      if (x < x0 - 12) continue;
      const y = Math.max(72, surfaceHeight(x, z, seed, map));
      if (
        towns(Math.floor(x / 16), Math.floor(z / 16), seed, map).some(
          (v) => Math.hypot(x - v.x, z - v.z) < 43,
        )
      )
        continue;
      out.push({
        type: "cave",
        id: "cave:" + i + "," + j,
        x,
        y,
        z,
        center,
        width,
        name: "铃光洞口",
        radius: 5,
      });
    }
  return out;
}
export function rampHeight(e, x) {
  const d = x - e.center;
  if (d >= 0) return 55 + Math.floor(Math.min(1, d / e.width) * (e.y - 55));
  if (d >= -48) return 34 + Math.floor(((d + 48) * 21) / 48);
  return 4 + Math.floor((Math.max(0, d + 96) * 30) / 48);
}

// Stepped ramps are cut last, with solid support across intersecting hollows.
// Rounded stone treads rise in half-block increments so children can walk back up.
export function ramp(put, e, x, z) {
  const side = Math.abs(z - e.z),
    d = x - e.center;
  if (side > 3 || x > e.x + 4 || d < -96) return;
  const y = rampHeight(e, x);
  if (side === 3) {
    if (x === e.x || x === e.x - 1) {
      for (let i = 0; i < 4; i++) put(x, y + i, z, 3);
      put(x, y + 4, z, 51);
    }
    return;
  }
  const step = y > rampHeight(e, x - 1);
  for (let i = 1; i < 4; i++) put(x, y - i, z, 3);
  put(x, y, z, step ? 59 | 256 : d < -60 ? 58 : 4);
  for (let j = 1; j <= (x >= e.x - 2 ? 10 : 5); j++) put(x, y + j, z, 0);
  if (side === 2 && d % 6 === 0)
    put(x, y + 1, z, d < -72 ? 57 : d < -18 ? 51 : 52);
  if (side === 2 && x === e.x) put(x, y + 1, z, 51);
}
export function hollowColumn(put, x, z, h, seed) {
  const gx = Math.round(x / 48),
    gz = Math.round(z / 48),
    dx = x - gx * 48,
    dz = z - gz * 48;
  const near = Math.min(Math.abs(dx), Math.abs(dz)),
    r2 = dx * dx + dz * dz;
  if (near > 7 && r2 > 16 * 16) return;
  for (const floor of floors) {
    if (h < floor + 8) break;
    const kind = band(h - floor),
      deep = kind === 2;
    const macro = noise3(x / 23, floor / 17, z / 23, seed + 384);
    const bend = (macro - 0.5) * 8;
    const distance = Math.min(
      Math.abs(dx + bend * smooth(4, 19, Math.abs(dz))),
      Math.abs(dz - bend * smooth(4, 19, Math.abs(dx))),
    );
    const width = 2.75 + macro * 1.7;
    const radius = (deep ? 12 : kind === 1 ? 11 : 9) + macro * 3;
    if (distance > width + 1 && r2 > radius * radius + 30) continue;
    // A vertical noise field carves the vault, including side alcoves and ledges.
    const ripple = noise3(x / 7, (floor + 4) / 6, z / 7, seed + 855);
    const vault =
      (1 - r2 / (radius * radius)) * (deep ? 10 : kind === 1 ? 8 : 6);
    let ceiling = Math.min(
      h - 3,
      floor + Math.floor(4 + Math.max(0, vault) + (ripple - 0.5) * 4),
    );
    if (distance > width && vault < 0) continue;
    const roll = hash(x + floor * 31, z, seed + 937);
    // Dry banks on the axes keep both paths open around the underground lake.
    const lake =
      kind === 1 &&
      ((gx + gz) % 2 !== 0 || (gx === -1 && gz === -2)) &&
      (dx / 8) ** 2 + ((dz + 6) / 4.7) ** 2 < 0.86 + ripple * 0.3 &&
      dz <= -2;
    for (let y = floor + 1; y <= ceiling; y++) {
      if (
        y > floor + 3 &&
        y >= ceiling - 2 &&
        noise3(x / 6, y / 3, z / 6, seed + 1053) < 0.29
      )
        break;
      put(x, y, z, 0);
    }
    // Outcrops on the far lip frame the paths without blocking the banks.
    if (
      kind === 1 &&
      dz <= -5 &&
      Math.abs(Math.abs(dx) - 5) + Math.abs(dz + 7) <= 2
    ) {
      const tip = Math.abs(Math.abs(dx) - 5) + Math.abs(dz + 7);
      const tall = tip === 0 ? 4 : tip === 1 ? 2 : 1;
      if (roll > 0.25 || tip < 2) {
        for (let k = 0; k <= tall; k++) put(x, floor + k, z, 60);
        put(x, floor + tall + 1, z, 51);
        continue;
      }
    }
    if (lake) {
      put(x, floor - 1, z, 58);
      put(x, floor, z, 35);
      continue;
    }
    if (deep) {
      put(x, floor, z, roll < 0.09 ? 60 : 58);
      const offset = Math.abs(Math.abs(dx) - 4) + Math.abs(Math.abs(dz) - 5);
      if (offset <= 1) {
        const lift = floor + 4 + (dx > 0 ? 1 : 0) + (dz < 0 ? 1 : 0);
        put(x, lift, z, 58);
        if (offset === 0) {
          put(x, lift - 1, z, 60);
          put(x, lift + 1, z, 57);
        } else if (roll > 0.67) put(x, lift + 1, z, 57);
      }
    } else if (kind === 1 && roll < 0.22) put(x, floor, z, 60);
    if (near >= 2 && roll < (deep ? 0.135 : 0.085)) {
      put(x, floor + 1, z, deep ? 57 : kind === 1 ? 51 : 52);
    } else if (kind === 1 && near >= 2 && vault > 2 && roll > 0.956) {
      const tall = 2 + Math.floor(3 * ripple);
      for (let i = 1; i <= tall; i++) put(x, floor + i, z, 60);
      put(x, floor + tall + 1, z, 51);
    }
  }
}
