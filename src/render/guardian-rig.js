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
import { sculpt, eyes, sides } from "./sculpt-pool.js";
export function guardian(v, f, t) {
  const i = f.i,
    [coat, cream, accent] = palette[i];
  const { slow, lift, strike, sink, hop, hover, recoil, stretch } = pose(f, t);
  const anchor = {
    x: f.x,
    y: f.y + hover + 0.85 * hop + 0.068 * recoil,
    z: f.z,
    yaw: f.yaw,
    hitFlash: f.hitFlash,
  };
  v.contacts?.add(anchor, 2.4, 0.92);
  const S = sculpt(v.sculpt, anchor),
    width = 1 / Math.sqrt(stretch),
    sway = 0.031 * slow * (1 - sink);
  const b = (shape, x, y, z, w, h, d, c, m = "matte", rz = 0, rx = 0, ry = 0) =>
    S(
      shape,
      x * width,
      y * stretch + sway * Math.min(1, y),
      z + 0.09 * recoil,
      w * width,
      h * stretch,
      d,
      c,
      m,
      rz,
      rx,
      ry,
    );
  const gem = (x, y, z, r, c = accent, angle = 0) =>
    b("crystal", x, y, z, r, 1.28 * r, r * 0.76, c, "emissive", 0, 0, angle);
  const face = (y, z, c) => {
    b("sphere", 0, y, z, 1.385, 1.044, 0.625, c, "skin");
    eyes(b, y + 0.091, z - 0.289, 0.273, 0.158, f.state === "stun");
    for (const s of sides) {
      b(
        "sphere",
        0.46 * s,
        y - 0.066,
        z - 0.232,
        0.177,
        0.086,
        0.056,
        coral,
        "skin",
      );
      b(
        "sphere",
        s * 0.05,
        y - 0.117,
        z - 0.303,
        0.127,
        0.044,
        0.029,
        ink,
        "skin",
        s * 0.34,
      );
    }
  };
  if (i !== 1 && i !== 5)
    for (const s of sides) {
      b("sphere", s * 0.414, 0.23, -0.076, 0.615, 0.458, 0.773, coat, "skin");
      b("sphere", s * 0.414, 0.159, -0.34, 0.467, 0.222, 0.249, accent);
    }
  const armY = 1.064 + 0.549 * lift - 0.385 * strike;
  if (i === 0) {
    b("skirt", 0, 1.139, 0, 1.665, 1.71, 1.393, cream, "skin");
    face(1.354, -0.475, cream);
    for (const s of sides) {
      b(
        "capsule",
        s * 0.766,
        armY,
        -0.042,
        0.447,
        0.766,
        0.478,
        cream,
        "skin",
        s * (0.72 + lift * 0.8),
      );
      b(
        "leaf",
        s * 0.201,
        0.761,
        -0.721,
        0.242,
        0.497,
        0.1,
        "#359555",
        "matte",
        -s * 1.209,
      );
      b(
        "leaf",
        s * 0.175,
        3.019,
        0.014,
        0.267,
        0.61,
        0.13,
        s < 0 ? "#93c640" : "#56ab4e",
        "matte",
        -s * 0.818 + slow * 0.166,
      );
    }
    gem(0, 0.785, -0.813, 0.239, "#8de84f");
    b("cylinder", 0, 1.942, 0, 2.428, 0.192, 2.261, "#ffc260", "skin");
    for (let j = 0; j < 18; j++) {
      const a = (j * Math.PI) / 9;
      b(
        "capsule",
        Math.sin(a) * 0.932,
        1.885,
        Math.cos(a) * 0.869,
        0.105,
        0.612,
        0.107,
        "#ffe19a",
        "skin",
        0,
        1.54,
        a,
      );
    }
    b("sphere", 0, 2.069, 0, 2.792, 0.34, 2.526, "#ca3434", "skin");
    b("dome", 0, 2.508, 0, 2.77, 0.931, 2.55, coat, "skin");
    // A tiny sprig leans with the windup instead of changing the hitbox.
    for (const s of sides)
      b(
        "leaf",
        s * 0.138,
        2.997,
        0.059,
        0.241,
        0.452,
        0.119,
        s < 0 ? "#91cc43" : "#58b664",
        "skin",
        -s * 0.96 + 0.12 * slow - 0.23 * lift,
      );
    for (let j = 0; j < 12; j++) {
      const a = (Math.PI * j) / 6,
        rad = j % 2 ? 0.686 : 0.945,
        r = j % 2 ? 0.348 : 0.238;
      b(
        "sphere",
        1.371 * rad * Math.sin(a),
        2.039 + 0.924 * Math.sqrt(1 - rad * rad),
        1.255 * rad * Math.cos(a),
        r,
        0.109,
        r,
        white,
        "skin",
        0,
        Math.asin(rad) * 0.819,
        a,
      );
    }
  } else if (i === 1) {
    b("sphere", 0, 0.938, 0.028, 1.924, 1.392, 1.69, cream, "gloss");
    b("dome", 0, 1.699, 0.118, 2.226, 1.302, 1.998, coat, "gloss");
    face(1.25, -0.643, "#ffcf67");
    for (const s of sides) {
      const open = 0.18 + 0.651 * lift;
      for (let j = 0; j < 3; j++)
        b(
          "crystal",
          s * (0.36 + 0.133 * j),
          1.965 - j * 0.136,
          -0.697,
          0.112,
          0.16,
          0.089,
          "#edffb1",
          "gloss",
          s * 0.358,
        );
      b(
        "dome",
        s * (0.746 + 0.187 * lift),
        1.373,
        0.177,
        0.908,
        1.573,
        1.909,
        "#16a69d",
        "gloss",
        -s * (1.128 - open),
      );
      b(
        "torus",
        s * (0.831 + 0.216 * lift),
        1.47,
        -0.717,
        0.419,
        0.51,
        0.434,
        gold,
        "gloss",
      );
      for (let j = 0; j < 3; j++) {
        const gait = Math.sin(6 * t + j * Math.PI + s * 1.571),
          z = 0.551 * (j - 1);
        b(
          "capsule",
          s * 0.944,
          0.616,
          z,
          0.279,
          0.738,
          0.299,
          cream,
          "skin",
          s * 0.899,
        );
        b(
          "capsule",
          s * 1.228,
          0.317 + 0.05 * gait,
          z + 0.073 * gait,
          0.214,
          0.631,
          0.217,
          gold,
          "gloss",
          s * 0.18,
          0.15 * gait,
        );
      }
      b(
        "skirt",
        s * 0.378,
        2.281,
        -0.548,
        0.463,
        0.798,
        0.43,
        gold,
        "gloss",
        -0.48 * s,
      );
      b(
        "cone",
        s * 0.47,
        2.837,
        -0.567,
        0.332,
        0.659,
        0.288,
        "#ffec96",
        "gloss",
        0.386 * s,
      );
    }
    gem(0, 1.976, -0.872, 0.363, accent, t * 0.82);
  } else if (i === 2) {
    b("sphere", 0, 1.206, 0, 1.57, 1.931, 1.457, coat);
    face(1.32, -0.492, cream);
    for (let j = -3; j <= 3; j++) {
      const a = 0.431 * j + 0.051 * slow;
      b(
        "leaf",
        0.807 * Math.sin(a),
        1.885 + 0.681 * Math.cos(a),
        0.094,
        0.607,
        1.329,
        0.273,
        j % 2 ? "#a1dc49" : "#48bb61",
        "matte",
        -a,
        -0.11,
      );
      b(
        "leaf",
        0.702 * Math.sin(a),
        1.843 + 0.577 * Math.cos(a),
        -0.09,
        0.121,
        1.004,
        0.096,
        "#ddf464",
        "matte",
        -a,
      );
    }
    for (const s of sides)
      for (let j = 0; j < 6; j++) {
        const a = t * 3.21 - j * 0.613,
          x = s * (0.716 + j * 0.211),
          y = 1.13 + 0.206 * Math.sin(a) + j * (lift * 0.15 - 0.098 * strike),
          z = -0.237 + 0.182 * Math.cos(a);
        b(
          "capsule",
          x,
          y,
          z,
          0.293,
          0.425,
          0.286,
          j % 2 ? "#48af57" : coat,
          "matte",
          1.571 + 0.32 * Math.cos(a),
        );
        if (j === 5) gem(x, y, z, 0.388, "#ffa42b");
      }
    for (let j = 0; j < 5; j++) {
      const a = t * 0.505 + j * 1.257;
      b(
        "leaf",
        0.248 * Math.sin(a),
        2.053 + 0.248 * Math.cos(a),
        -0.692,
        0.295,
        0.47,
        0.177,
        "#ff8655",
        "skin",
        -a,
      );
    }
    gem(0, 2.053, -0.781, 0.286, "#ffdb41");
    for (const s of sides)
      b(
        "leaf",
        s * 0.339,
        0.725,
        -0.66,
        0.389,
        0.685,
        0.187,
        s < 0 ? "#59b654" : "#9cc753",
        "skin",
        -s * 0.96 + 0.07 * slow,
      );
  } else if (i === 3) {
    b("cone", 0, 1.562, 0, 2.027, 2.599, 1.722, coat);
    b("sphere", 0, 1.538, 0, 1.591, 1.46, 1.445, "#84d4ff", "skin");
    for (let j = -2; j <= 2; j++)
      b(
        "crystal",
        j * 0.299,
        0.443 + 0.072 * (j % 2),
        -0.727 + 0.036 * j * j,
        0.116,
        0.176,
        0.093,
        "#cfedff",
        "skin",
      );
    face(1.49, -0.533, cream);
    b("torus", 0, 2.018, 0, 1.812, 1.588, 1.29, "#2463aa", "gloss", 0, 1.571);
    for (let j = -2; j <= 2; j++) {
      const k = Math.abs(j);
      b(
        "crystal",
        j * 0.312,
        2.345 - 0.086 * k,
        0.036,
        0.516,
        1.583 - 0.293 * k,
        0.601,
        k % 2 ? accent : "#bbf7ff",
        "gloss",
        -0.172 * j,
      );
    }
    for (const s of sides) {
      b(
        "capsule",
        s * 0.795,
        armY,
        -0.121,
        0.449,
        0.81,
        0.445,
        coat,
        "matte",
        s * (0.4 + lift),
      );
      for (let j = 0; j < 3; j++)
        b(
          "crystal",
          s * (0.722 + j * 0.152),
          1.59 - j * 0.112,
          -0.269,
          0.328,
          0.94 - j * 0.136,
          0.491,
          j === 1 ? "#2699dc" : accent,
          "gloss",
          -s * (0.37 + j * 0.289),
        );
    }
    for (let j = -2; j <= 2; j++)
      b(
        "crystal",
        j * 0.272,
        0.746 + 0.097 * Math.sin(t * 3 + j),
        -0.85 + 0.067 * j * j,
        0.244,
        0.492,
        0.201,
        j % 2 ? cream : accent,
        "gloss",
        0.185 * slow,
        0,
        t + j,
      );
    gem(0, 1.013, -0.837, 0.312);
  } else if (i === 4) {
    b("torus", 0, 1.937, 0.613, 2.91, 2.91, 1.126, gold, "gloss");
    b("torus", 0, 1.937, 0.608, 2.416, 2.416, 0.783, "#ff982e", "emissive");
    for (let j = 0; j < 12; j++) {
      const a = t * 0.417 + (j * Math.PI) / 6;
      b(
        "crystal",
        1.329 * Math.sin(a),
        1.937 + 1.329 * Math.cos(a),
        0.615,
        0.187,
        0.423,
        0.205,
        "#ffdd6b",
        "gloss",
        -a,
      );
    }
    b("capsule", 0, 1.277, 0, 1.646, 2.258, 1.337, coat, "skin");
    face(1.48, -0.517, cream);
    for (const s of sides) {
      b(
        "capsule",
        s * 0.832,
        armY,
        -0.198,
        0.479,
        0.968,
        0.523,
        coat,
        "skin",
        s * (0.47 + lift),
      );
      b(
        "dome",
        s * 0.852,
        armY + 0.32,
        -0.17,
        0.753,
        0.479,
        0.751,
        gold,
        "gloss",
      );
      for (let j = 0; j < 3; j++) {
        const a =
            0.788 +
            j * 0.456 +
            (f.air ? 0.45 * Math.sin(t * 5 - 0.311 * j) : 0.137 * lift),
          len = 1.94 - 0.235 * j;
        b(
          "leaf",
          s * (0.661 + Math.sin(a) * len * 0.43),
          1.443 + Math.cos(a) * len * 0.53,
          0.231 - 0.115 * j,
          0.613,
          len,
          0.284,
          j === 1 ? gold : cream,
          "skin",
          -s * a,
        );
      }
    }
    b("dome", 0, 2.245, 0, 1.742, 0.675, 1.501, gold, "gloss");
    for (let j = -1; j <= 1; j++)
      b(
        "cone",
        j * 0.435,
        2.473,
        -0.285,
        0.445,
        0.681,
        0.457,
        gold,
        "gloss",
        -j * 0.27,
      );
    b("torus", 0, 0.848, -0.649, 0.532, 0.532, 0.256, gold, "gloss");
    gem(0, 0.848, -0.662, 0.268, "#ffa738", -0.17 * slow);
    gem(0, 2.153, -0.771, 0.291, "#52dfff");
    gem(0, 3.193 + 0.084 * slow, 0, 0.667, "#ffb824", t);
    b("torus", 0, 1.224, 0.774, 0.936, 0.936, 0.656, gold, "gloss");
    gem(0, 1.224, 0.876, 0.685, "#ff7142");
  } else {
    // Bell-shaped robe and a stitched stellar hem. Five orbiting
    // crystals remain separate from the character's moving core.
    b("skirt", 0, 0.906, 0, 1.618, 1.512, 1.375, "#59399a", "skin");
    b(
      "torus",
      0,
      0.187,
      0,
      1.655,
      1.427,
      0.536,
      "#b481f2",
      "skin",
      0,
      Math.PI / 2,
    );
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      b(
        "crystal",
        0.791 * Math.sin(a),
        0.306 + 0.054 * (j % 2),
        0.668 * Math.cos(a),
        0.099,
        j % 2 ? 0.127 : 0.201,
        0.105,
        j % 2 ? "#b0f7ff" : "#fff1ab",
        "skin",
        0.14 * slow,
        0,
        a,
      );
    }
    b("torus", 0, 2.21, 0, 1.426, 1.271, 0.78, "#57368d", "gloss", 0, 1.571);
    b("sphere", 0, 1.696, 0, 1.673, 1.578, 1.463, coat, "skin");
    face(1.616, -0.46, "#f7ccff");
    for (const s of sides) {
      b(
        "skirt",
        s * 0.716,
        2.186,
        0,
        0.422,
        0.724,
        0.432,
        cream,
        "gloss",
        -s * 0.62,
      );
      b(
        "cone",
        s * 0.812,
        2.697,
        0,
        0.292,
        0.65,
        0.271,
        accent,
        "gloss",
        0.385 * s,
      );
      b(
        "leaf",
        s * 0.63,
        armY,
        0.028,
        0.42,
        1.026,
        0.257,
        "#cc92ff",
        "matte",
        s * 0.795,
      );
    }
    b("torus", 0, 0.925, -0.618, 0.784, 0.784, 0.702, "#472690", "gloss");
    gem(0, 0.92, -0.827, 0.527, accent, t);
    for (let j = 0; j < 5; j++) {
      for (let h = 0; h < 3; h++) {
        const a = t * 1.018 + j * ((2 * Math.PI) / 5) - h * 0.083;
        gem(
          1.623 * Math.sin(a),
          1.424 +
            0.836 * Math.sin(2 * a + 0.35) -
            0.48 * Math.pow(Math.max(0, -Math.cos(a)), 8),
          1.37 * Math.cos(a),
          h === 0 ? 0.32 : 0.132 / h,
          h === 0 ? "#ffb5ed" : accent,
          2 * t + j,
        );
      }
    }
  }
}
