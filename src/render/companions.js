import { sculpt, eyes, sides, milk, ink, honey } from "./sculpt-pool.js";
export function companion(a, d, t, pool) {
  const { kind } = d,
    fox = kind === "fennec",
    bunny = kind === "bunny",
    deer = kind === "fawn",
    dragon = kind === "drake",
    panda = kind === "panda",
    bird = kind === "finch";
  const { fur, accent } = d;
  const beat = Math.sin((bird ? 15 : 8) * t + (a.phase || 0)),
    walk = a.moving ? beat : 0;
  const lift = a.sleeping
    ? 0
    : Math.abs(walk) * 0.07 + (bird ? 0.19 + beat * 0.045 : 0);
  const p = { ...a, y: a.y + lift },
    b = sculpt(pool, p);
  const Y = bird ? 0.47 : deer ? 0.81 : 0.655,
    Z = bird ? -0.06 : -0.265;
  const hx = bunny ? 0.65 : deer ? 0.48 : 0.61;
  if (bird) {
    b("sphere", 0, Y, 0, 0.63, 0.62, 0.59, fur);
    b("sphere", 0, Y - 0.086, -0.135, 0.48, 0.4, 0.39, milk);
    b("cone", 0, Y, -0.348, 0.14, 0.18, 0.124, honey, "skin", 0, -1.57);
    b(
      "leaf",
      0.03,
      Y + 0.338,
      0.025,
      0.13,
      0.23,
      0.085,
      accent,
      "matte",
      -0.48,
      0.31,
    );
    b("leaf", 0, Y - 0.02, 0.34, 0.205, 0.38, 0.075, accent, "matte", 0, 1.3);
    for (const s of sides) {
      b(
        "leaf",
        s * 0.357,
        Y - 0.012,
        0,
        0.255,
        0.4,
        0.1,
        accent,
        "matte",
        -s * (1.53 + 0.61 * beat),
        0.16,
      );
      b(
        "sphere",
        s * 0.103,
        Y - 0.274,
        -0.04,
        0.116,
        0.08,
        0.18,
        honey,
        "skin",
      );
    }
    eyes(b, Y + 0.055, -0.284, 0.125, 0.068, a.sleeping);
    return lift;
  }
  b(
    deer ? "capsule" : "sphere",
    0,
    deer ? 0.51 : 0.375,
    0.08,
    panda ? 0.65 : fox ? 0.43 : deer ? 0.44 : 0.545,
    deer ? 0.79 : 0.53,
    deer ? 0.46 : 0.68,
    fur,
    "matte",
    0,
    deer ? 1.57 : 0,
  );
  if (deer)
    b("capsule", 0, 0.638, -0.19, 0.29, 0.5, 0.26, fur, "matte", 0, -0.4);
  b("sphere", 0, Y, Z, hx, deer ? 0.45 : 0.535, 0.51, fur);
  b("sphere", 0, Y - 0.095, Z - 0.2, 0.315, 0.178, 0.151, milk, "skin");
  b(
    fox ? "cone" : "sphere",
    0,
    Y - 0.055,
    Z - 0.278,
    0.09,
    fox ? 0.12 : 0.066,
    0.065,
    ink,
    "gloss",
    0,
    fox ? -1.57 : 0,
  );
  for (const s of sides) {
    if (panda) {
      // The persisted kind is "panda", but this companion is a maple raccoon.
      b("sphere", s * 0.209, Y + 0.186, Z + 0.03, 0.217, 0.226, 0.19, accent);
      b(
        "sphere",
        s * 0.211,
        Y + 0.195,
        Z - 0.022,
        0.154,
        0.161,
        0.103,
        milk,
        "skin",
      );
      b(
        "sphere",
        s * 0.158,
        Y - 0.047,
        Z - 0.194,
        0.228,
        0.135,
        0.077,
        "#ffe1ac",
        "skin",
        s * 0.41,
      );
      b(
        "capsule",
        s * 0.125,
        Y + 0.109,
        Z - 0.201,
        0.045,
        0.153,
        0.056,
        milk,
        "skin",
        s * 1.57,
      );
      b(
        "sphere",
        s * 0.201,
        Y - 0.069,
        Z - 0.218,
        0.07,
        0.039,
        0.027,
        "#ff9168",
        "skin",
      );
      b(
        "sphere",
        s * 0.13,
        Y + 0.012,
        Z - 0.218,
        0.173,
        0.185,
        0.054,
        accent,
        "matte",
        s * 0.44,
      );
    }
    if (bunny || fox) {
      const h = bunny ? 0.51 : 0.444,
        x = bunny ? 0.148 : 0.212,
        r = -s * (bunny ? 0.155 : 0.48) + 0.055 * beat;
      b(
        bunny ? "capsule" : "leaf",
        s * x,
        Y + 0.307,
        Z + 0.028,
        bunny ? 0.145 : 0.312,
        h,
        0.152,
        fox ? accent : fur,
        "matte",
        r,
      );
      b(
        "leaf",
        s * x,
        Y + 0.319,
        Z - 0.048,
        bunny ? 0.089 : 0.186,
        h * 0.76,
        0.05,
        "#ffa795",
        "skin",
        r,
      );
    }
    if (deer || dragon) {
      b(
        "leaf",
        s * 0.225,
        Y + 0.115,
        Z + 0.015,
        0.13,
        0.28,
        0.09,
        accent,
        "matte",
        -s * 1.02,
      );
      b(
        "cone",
        s * 0.132,
        Y + 0.25,
        Z + 0.06,
        0.105,
        0.265,
        0.118,
        deer ? "#987154" : honey,
        "skin",
        -s * 0.22,
      );
      if (deer) {
        b(
          "cone",
          s * 0.187,
          Y + 0.258,
          Z + 0.05,
          0.07,
          0.14,
          0.073,
          "#987154",
          "skin",
          -s * 0.92,
        );
        for (let j = 0; j < 3; j++)
          b(
            "sphere",
            s * 0.192,
            0.575,
            0.23 - j * 0.11,
            0.058,
            0.056,
            0.06,
            "#fffdf2",
            "skin",
          );
      } else
        for (let j = 0; j < 2; j++)
          b(
            "leaf",
            s * (0.323 + j * 0.022),
            0.565 - j * 0.09,
            0.138 + j * 0.1,
            0.255,
            0.592 - j * 0.08,
            0.089,
            j ? accent : "#d7b0ff",
            "matte",
            -s * (0.91 + beat * 0.31 + j * 0.29),
            0.27,
          );
    }
    for (const z of [-0.075, 0.265]) {
      const dy = walk * s * Math.sign(z);
      b(
        "capsule",
        s * (deer ? 0.125 : 0.147),
        (deer ? 0.214 : 0.136) + dy * 0.034,
        z + 0.058 * dy,
        deer ? 0.102 : 0.152,
        deer ? 0.426 : 0.266,
        0.16,
        accent,
        "matte",
        0,
        dy * 0.22,
      );
    }
    if (!panda)
      b(
        "sphere",
        s * (deer ? 0.15 : 0.19),
        Y - 0.056,
        Z - 0.188,
        0.092,
        0.052,
        0.036,
        "#ff9e92",
        "skin",
      );
  }
  eyes(
    b,
    Y + 0.022,
    Z - (panda ? 0.25 : 0.232),
    deer ? 0.095 : 0.119,
    panda ? 0.074 : 0.077,
    a.sleeping,
  );
  if (bunny || deer) b("sphere", 0, 0.39, 0.434, 0.22, 0.218, 0.204, milk);
  if (panda) {
    const arc = Math.sin(t * 2.2 + (a.phase || 0));
    b(
      "tail",
      -0.111,
      0.339,
      0.228,
      1,
      1,
      1,
      "#fff",
      "matte",
      0.075 * arc,
      a.sleeping ? 0.52 : 0.045 * arc,
      0.07 * arc,
    );
  }
  if (fox || dragon) {
    const n = dragon ? 5 : 2;
    for (let j = 0; j < n; j++) {
      const u = j / n;
      b(
        "sphere",
        (0.18 + Math.sin(t * 3) * 0.062) * u,
        0.335 + (fox ? 0.43 : 0.23) * u,
        0.38 + 0.53 * u,
        fox ? 0.31 : 0.222 - 0.09 * u,
        fox ? 0.34 : 0.218 - 0.08 * u,
        fox ? 0.4 : 0.213,
        fox ? accent : fur,
      );
    }
    b(
      "cone",
      0.17,
      0.53,
      0.88,
      0.213,
      0.31,
      0.2,
      dragon ? honey : milk,
      "skin",
      0,
      1.1,
    );
  }
  return lift;
}
export function farm(a, t, pool) {
  const step = a.moving ? Math.sin(t * 9) : 0,
    wool = a.growAt > 0 ? "#ffe3bf" : "#fff5da";
  if (a.kind === "sheep") {
    // Offset the fleece and face before applying lamb / sleep scaling.
    const limb = sculpt(pool, a),
      lift = -0.06 + Math.abs(step) * (a.shorn ? 0.006 : 0.02),
      b = (shape, x, y, ...part) => limb(shape, x, y + lift, ...part);
    b("capsule", 0, 0.609, 0, 0.55, 0.95, 0.46, "#d8bd97", "skin", 0, 1.571);
    if (!a.shorn) {
      b("sphere", 0, 0.714, 0, 0.71, 0.69, 1.02, wool);
      for (const s of sides)
        for (let i = -1; i <= 1; i++)
          b(
            "sphere",
            s * 0.193,
            0.69 + 0.04 * (1 - i * i),
            i * 0.302,
            0.5,
            0.6,
            0.54,
            wool,
          );
    }
    b("sphere", 0, 0.787, -0.528, 0.496, 0.492, 0.426, "#96604a", "skin");
    b("sphere", 0, 0.957, -0.53, 0.48, 0.26, 0.401, wool);
    b("sphere", 0, 0.699, -0.695, 0.294, 0.157, 0.134, "#e3aa85", "skin");
    eyes(b, 0.827, -0.719, 0.108, 0.064, a.sleeping);
    for (const s of sides) {
      b(
        "capsule",
        s * 0.253,
        0.831,
        -0.55,
        0.137,
        0.222,
        0.118,
        "#ba805e",
        "skin",
        s * 0.94,
      );
      b("sphere", s * 0.049, 0.718, -0.761, 0.031, 0.028, 0.015, ink, "skin");
      // Pivot at the hip instead of sliding the entire leg. The smaller
      // shorn body has no outer fleece to cover a wide stance.
      for (const end of sides) {
        const angle = step * s * end * 0.24;
        limb(
          "capsule",
          s * (a.shorn ? 0.105 : 0.18),
          0.185,
          end * (a.shorn ? 0.17 : 0.295) + 0.18 * Math.sin(angle),
          0.165,
          0.36,
          0.175,
          "#885445",
          "matte",
          a.shorn ? 0.08 * s : 0,
          -angle,
        );
      }
    }
  } else {
    const b = sculpt(pool, { ...a, y: a.y + 0.026 * Math.abs(step) }),
      feathers = a.growAt > 0 ? "#ffda57" : wool;
    b("sphere", 0, 0.325, 0, 0.526, 0.45, 0.689, feathers);
    b("sphere", 0, 0.59, -0.249, 0.41, 0.399, 0.4, feathers);
    b(
      "cone",
      0,
      0.545,
      -0.477,
      0.258,
      0.244,
      0.102,
      "#ff8d1e",
      "skin",
      0,
      -1.58,
    );
    eyes(b, 0.633, -0.417, 0.101, 0.056, a.sleeping);
    for (const s of sides) {
      b(
        "leaf",
        s * 0.238,
        0.349,
        0.03,
        0.247,
        0.442,
        0.093,
        "#ffdc88",
        "matte",
        0,
        1.36,
        s * 1.57,
      );
      b(
        "sphere",
        s * 0.116,
        0.071,
        step * s * 0.06 - 0.046,
        0.162,
        0.14,
        0.263,
        "#f28a26",
        "skin",
      );
    }
  }
}
