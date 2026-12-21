// Draw the six characters in local space. All joints use the encounter clock,
// including pause and retry. The world-space target and the camera never shake.
export const palette = [
  ["#eb5849", "#fff2cd", "#ffcd55"],
  ["#f79735", "#263854", "#39dacf"],
  ["#23815d", "#ccf498", "#ffb455"],
  ["#5697de", "#ebfcff", "#65ecff"],
  ["#557b9f", "#fcf4da", "#ffcc4b"],
  ["#9359dc", "#ffcdf3", "#65f1ff"],
];
const clamp = (x) => Math.max(0, Math.min(1, x));
function ease(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
const ink = "#253457",
  white = "#fffef2",
  gold = "#ffc846",
  coral = "#fe8e79";
export function pose(f, t) {
  const warn = f.state === "warn",
    cast = f.state === "cast",
    rest = f.state === "stun";
  const u = warn ? clamp(1 - f.left / f.duration) : 0;
  const v = cast ? clamp(1 - f.left / 0.36) : 0;
  const lift = warn ? ease(u * 1.6) * (1 - ease((u - 0.82) / 0.18)) : 0;
  const strike = warn ? ease((u - 0.82) / 0.18) : cast ? 1 - ease(v) : 0;
  const sink = rest
    ? ease((f.openFor - f.left) / 0.25) * ease(f.left / 0.32)
    : 0;
  const hop =
    f.i === 0 && warn && f.shape === "near"
      ? Math.sin(Math.PI * clamp((u - 0.36) / 0.64))
      : 0;
  const hover = f.i === 5 ? 0.19 + 0.09 * Math.sin(t * 2.7) : 0;
  const recoil = clamp(f.hitFlash / 0.14);
  const slow = Math.sin(t * 2.7 + f.i);
  const top =
    f.i === 0
      ? -0.14 * lift + 0.13 * hop
      : f.i === 1
        ? -0.11 * lift
        : 0.045 * lift;
  const stretch = 1 + top - 0.1 * strike - 0.055 * recoil - 0.1 * sink;
  return { u, v, slow, lift, strike, sink, hop, hover, recoil, stretch };
}
export function guardian(v, f, t) {
  const i = f.i,
    [coat, cream, accent] = palette[i];
  const { u, slow, lift, strike, sink, hop, hover, recoil, stretch } = pose(
    f,
    t,
  );
  const sway = 0.03 * slow * (1 - sink);
  const front = i === 1 ? -0.86 : -0.74;
  const p = {
    x: f.x,
    y: f.y + hover + hop * 0.85 + 0.07 * recoil,
    z: f.z,
    yaw: f.yaw,
  };
  const width = 1 / Math.sqrt(stretch);
  const colorShift = recoil * 0.32;
  const box = (x, y, z, w, h, d, c, rx = 0, rz = 0) => {
    if (v.n >= v.mesh.instanceMatrix.count) return;
    v.cube(
      p,
      x * width,
      y * stretch + sway * Math.min(1, y),
      z + 0.095 * recoil,
      w * width,
      h * stretch,
      d,
      c,
      rx,
      rz,
    );
    if (colorShift > 0 && v.n > 0 && v.n < v.mesh.instanceMatrix.count)
      v.mesh.setColorAt(v.n - 1, v.c.lerp(v.glint, colorShift));
  };
  const gem = (x, y, z, r, c) => {
    box(x, y, z, r, r, 0.1, c, 0, 0.785);
    box(
      x - r * 0.08,
      y + r * 0.12,
      z - 0.061,
      r * 0.34,
      r * 0.34,
      0.04,
      white,
      0,
      0.785,
    );
  };
  const cap = i === 1 ? 1.06 : 1.22;
  const sleep = sink > 0.4 || Math.sin(t * 1.2 + i) > 0.997;
  const dark = i === 1;
  const feet = i === 5 ? 0 : i === 1 ? 3 : 1;
  for (const s of [-1, 1]) {
    for (let j = 0; j < feet; j++) {
      const x = s * (i === 1 ? 0.76 : 0.45),
        y = 0.24 + (i === 1 ? 0.055 * Math.sin(t * 6 + j * 2 + s) : 0),
        z = i === 1 ? j * 0.55 - 0.56 : 0;
      box(
        x,
        y,
        z,
        i === 1 ? 0.43 : 0.58,
        0.44,
        i === 1 ? 0.42 : 0.74,
        i === 1 ? ink : coat,
      );
      box(x, y - 0.07, z - (i === 1 ? 0.2 : 0.35), 0.35, 0.16, 0.14, accent);
    }
  }
  box(0, 1.1, 0, 1.6, 1.46, 1.32, coat);
  box(0, cap, front + 0.08, 1.4, 1.1, 0.2, cream);
  for (const s of [-1, 1]) {
    const x = s * 0.31,
      y = cap + 0.16;
    box(
      x,
      y,
      front - 0.05,
      0.155,
      sleep ? 0.052 : 0.235,
      0.06,
      dark ? white : ink,
      0,
      sleep ? -s * 0.17 : 0,
    );
    if (!sleep)
      box(
        x + 0.029,
        y + 0.056,
        front - 0.089,
        0.063,
        0.064,
        0.025,
        dark ? accent : white,
      );
    box(s * 0.5, cap - 0.05, front - 0.055, 0.19, 0.077, 0.05, coral);
    box(
      s * 0.056,
      cap - 0.08,
      front - 0.07,
      0.13,
      0.042,
      0.042,
      dark ? white : ink,
      0,
      s * 0.38,
    );
    // Elbow bend moves the cuffs with the hands during anticipation.
    const up = lift * (i === 4 && f.shape === "drop" && s === -1 ? 0.32 : 1);
    const armY =
      1.05 +
      0.075 * Math.sin(t * 3 + s) +
      up * 0.95 -
      strike * 0.56 -
      sink * 0.23;
    const armX = s * (1.02 + 0.24 * up),
      armZ = -0.08 - 0.55 * strike;
    const sleeve = i === 3 || i === 4 ? 0.58 : 0.43;
    const angle = -s * (0.18 + up * 0.6);
    box(armX, armY, armZ, sleeve, 0.69, sleeve + 0.1, coat, 0.5 * up, angle);
    box(
      armX - s * 0.045,
      armY - 0.23,
      armZ - 0.08,
      sleeve + 0.06,
      0.17,
      sleeve + 0.17,
      up > 0.62 ? gold : accent,
      0.5 * up,
      angle,
    );
    box(
      armX + s * 0.07,
      armY + 0.08,
      armZ - 0.045 - sleeve / 2,
      sleeve * 0.59,
      0.31,
      0.14,
      up > 0.62 ? white : cream,
      0.36 * up,
      angle,
    );
  }
  box(0, 0.68, -0.7, 1.52, 0.24, 0.2, i === 0 ? "#2b966b" : accent);
  gem(0, 0.68, -0.85, 0.23, i === 1 ? gold : accent);
  if (i === 0) {
    // A tiered cap, cream gills, leaf pin and a sprouting pair of leaves.
    box(0, 1.91, 0, 2.25, 0.22, 1.92, cream);
    box(0, 2.12, 0, 2.69, 0.34, 2.19, "#cb423b");
    box(0, 2.35, 0, 2.31, 0.32, 1.98, coat);
    box(0, 2.62, 0, 1.72, 0.31, 1.62, coat);
    box(0, 2.84, 0, 0.98, 0.2, 1.14, coat);
    for (let j = -4; j <= 4; j++)
      box(j * 0.244, 1.879, -0.953, 0.095, 0.11, 0.052, "#efb35b");
    for (const s of [-1, 1]) {
      box(s * 0.99, 2.14, -1.106, 0.36, 0.19, 0.055, cream);
      box(s * 0.59, 2.37, -1.006, 0.29, 0.24, 0.05, white);
      box(s * 0.24, 2.62, -0.83, 0.29, 0.2, 0.06, cream);
      box(s * 1.35, 2.11, 0, 0.05, 0.21, 0.4, white);
      box(
        s * 0.17,
        3.02,
        0,
        0.39,
        0.17,
        0.23,
        s > 0 ? "#6bbc57" : "#a1df67",
        0,
        s * (0.48 + 0.11 * slow),
      );
      box(s * 0.28, 0.71, -0.845, 0.38, 0.16, 0.14, "#8dd963", 0, s * 0.33);
    }
    gem(-0.89, 2.31, -1.17, 0.24, gold);
  } else if (i === 1) {
    // Scarab shell with two hinged covers and a forked sun crest.
    box(0, 1.66, 0, 2.03, 0.53, 1.73, coat);
    box(0, 1.84, 0, 2.09, 0.13, 1.78, gold);
    box(0, 2.03, 0, 1.69, 0.31, 1.39, accent);
    box(0, 2.21, 0, 1.25, 0.13, 1.09, ink);
    for (const s of [-1, 1]) {
      box(s * 0.37, 2.49, -0.19, 0.26, 0.72, 0.33, gold, 0, -s * 0.56);
      box(s * 0.63, 2.76, -0.17, 0.29, 0.31, 0.35, coat);
      box(s * 0.61, 2.89, -0.18, 0.19, 0.16, 0.25, cream);
      const flap = 0.25 + 0.77 * lift + 0.06 * slow;
      box(
        s * (1.08 + flap * 0.5),
        1.44 + flap * 0.42,
        0.4,
        0.49,
        1.21,
        1.14,
        "#116474",
        0,
        -s * flap,
      );
      box(
        s * (1.09 + flap * 0.5),
        1.44 + flap * 0.42,
        -0.19,
        0.31,
        0.92,
        0.1,
        accent,
        0,
        -s * flap,
      );
      for (let k = 0; k < 3; k++)
        box(
          s * (0.43 + k * 0.21),
          1.64,
          -0.88,
          0.08,
          0.19,
          0.05,
          ink,
          0,
          -s * 0.4,
        );
    }
    gem(0, 1.84, -0.94, 0.39, gold);
  } else if (i === 2) {
    // Growing fern fronds and a five-petal flower on a moving headband.
    for (let j = -3; j <= 3; j++) {
      const a = j * 0.46;
      box(
        Math.sin(a) * (0.91 + lift * 0.18),
        1.77 + Math.cos(a) * 0.89,
        0,
        0.42,
        1.08,
        0.68,
        j % 2 ? "#72c641" : "#35a761",
        0,
        -a - 0.08 * slow,
      );
      box(
        Math.sin(a) * 0.99,
        1.77 + Math.cos(a) * 0.99,
        -0.35,
        0.066,
        0.49,
        0.04,
        "#c6ed76",
        0,
        -a,
      );
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const x =
            s * (0.97 + 0.13 * Math.sin(t * 2 + j * 0.9) + j * lift * 0.19),
          y = 2.22 - j * (0.28 - 0.13 * lift);
        box(x, y, 0.44, 0.23, 0.36, 0.24, "#236f52");
        box(
          x + s * 0.15,
          y,
          0.38,
          0.32,
          0.14,
          0.2,
          j % 2 ? "#c7f051" : "#63cf61",
          0,
          s * 0.58,
        );
        if (j === 5) gem(x, y - 0.11, 0.25, 0.28, gold);
      }
    }
    for (let j = 0; j < 5; j++) {
      const a = j * 1.257 + t * 0.2;
      box(
        0.28 * Math.cos(a),
        2.08 + 0.28 * Math.sin(a),
        -0.58,
        0.3,
        0.3,
        0.19,
        "#ff8c63",
        0,
        a,
      );
    }
    gem(0, 2.08, -0.73, 0.28, "#ffdf4e");
  } else if (i === 3) {
    for (let j = -2; j <= 2; j++) {
      const h = 1.14 - Math.abs(j) * 0.26 + lift * 0.19;
      box(
        j * 0.38,
        1.87 + h * 0.5,
        0,
        0.35,
        h,
        0.84,
        j % 2 ? accent : "#b8eaff",
        0,
        -j * 0.16,
      );
      box(j * 0.38, 1.87 + h, 0, 0.26, 0.27, 0.54, white, 0, 0.785);
      box(j * 0.38, 1.83 + h * 0.6, -0.43, 0.08, h * 0.44, 0.05, white);
    }
    box(0, 1.88, 0, 1.91, 0.24, 1.56, "#4486cb");
    for (const s of [-1, 1]) {
      box(s * 0.92, 1.57, 0, 0.28, 0.69, 1.22, cream);
      box(s * 0.61, 1.86, -0.79, 0.39, 0.15, 0.055, accent);
    }
    box(0, 0.76, -0.78, 1.88, 0.22, 0.32, "#2271bf");
    for (let j = 0; j < 4; j++)
      box(
        0.49 + j * 0.19,
        0.63 - j * 0.094 + 0.09 * Math.sin(t * 4 + j),
        -0.93,
        0.29,
        0.29,
        0.12,
        j % 2 ? "#337bc5" : "#57bbfd",
        0,
        -0.4,
      );
    gem(0, 1.86, -0.88, 0.25, white);
  } else if (i === 4) {
    box(0, 1.95, 0, 1.94, 0.36, 1.61, coat);
    box(0, 2.23, 0, 1.75, 0.22, 1.45, gold);
    for (const s of [-1, 1]) {
      box(s * 0.73, 2.49, -0.08, 0.26, 0.44, 1.23, gold);
      box(s * 0.49, 1.96, -0.83, 0.55, 0.095, 0.09, accent, 0, s * 0.31);
      for (let k = 0; k < 3; k++) {
        const flap = f.air ? 0.58 * Math.sin(t * 5 - k * 0.32) : 0.15 * lift;
        const x = s * (1.28 + k * 0.33),
          y = 1.47 + k * 0.23 + flap;
        box(
          x,
          y,
          0.57,
          0.44,
          f.air ? 1.43 : 0.7,
          0.3,
          k === 1 ? gold : cream,
          0,
          -s * 0.45,
        );
        box(
          x + s * 0.08,
          y + 0.19,
          0.36,
          0.21,
          0.26,
          0.12,
          accent,
          0,
          -s * 0.45,
        );
      }
    }
    gem(0, 2.14, -0.85, 0.32, "#69eee4");
    box(0, 1.22, 0.68, 1.15, 1.15, 0.18, ink, 0, 0.78);
    box(0, 1.22, 0.81, 0.77, 0.77, 0.22, "#ff8742", 0, 0.78);
    box(0, 1.22, 0.95, 0.5, 0.5, 0.13, white, 0, t);
    box(0, 3.16, 0, 0.73, 0.73, 0.69, accent, 0, 0.78);
    box(0, 3.19, -0.36, 0.37, 0.37, 0.09, white, 0, 0.78);
  } else {
    for (const s of [-1, 1]) {
      box(s * 0.54, 2.04, 0, 1.01, 1.05, 1.15, coat, 0, s * 0.77);
      box(s * 0.58, 2.08, -0.61, 0.64, 0.65, 0.11, cream, 0, 0.78);
      box(s * 0.66, 2.18, -0.69, 0.21, 0.22, 0.06, white, 0, 0.78);
    }
    gem(0, 0.44, -0.36, 0.45, accent);
    for (let j = 0; j < 5; j++) {
      const a = t + j * 1.257,
        x = (1.63 + 0.34 * lift) * Math.cos(a),
        y = 1.68 + 0.52 * Math.sin(a * 2),
        z = 1.38 * Math.sin(a);
      box(x, y, z, 0.27, 0.46, 0.29, accent, 0.4, a);
      box(x, y + 0.29, z, 0.16, 0.16, 0.16, cream, 0, 0.78);
    }
  }
  if (sink > 0)
    for (let j = 0; j < 3; j++)
      box(
        0.94 * Math.sin(t * 3 + j * 2.09),
        3.27,
        0.64 * Math.cos(t * 3 + j * 2.09),
        0.18,
        0.18,
        0.18,
        gold,
        0,
        t,
      );
}
