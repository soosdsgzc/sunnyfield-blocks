import { sculpt, eyes, sides, milk, ink } from "./sculpt-pool.js";
// Offset in the animal's local space. The rider must follow the saddle.
export const PONY_BODY_SHIFT = -0.1;
export function pony(a, t, pool) {
  const step = a.moving ? Math.sin(t * 13) : 0,
    // Keep the planted diagonal pair on the ground while the body bobs.
    limb = sculpt(pool, a),
    lift = PONY_BODY_SHIFT + Math.abs(step) * 0.038,
    b = (shape, x, y, ...part) => limb(shape, x, y + lift, ...part),
    bay = "#bc5d32",
    mane = "#542d30";
  b("capsule", 0, 0.92, 0, 0.716, 1.477, 0.72, bay, "matte", 0, 1.57);
  b("capsule", 0, 1.316, -0.56, 0.493, 1.09, 0.51, bay, "matte", 0, -0.42);
  b("sphere", 0, 1.695, -0.819, 0.643, 0.56, 0.786, bay, "skin");
  b("sphere", 0, 1.557, -1.108, 0.518, 0.324, 0.4, milk, "skin");
  b("sphere", 0, 1.81, -1.119, 0.103, 0.28, 0.11, milk);
  eyes(b, 1.743, -1.083, 0.216, 0.096, a.sleeping);
  for (let j = 0; j < 5; j++)
    b(
      "leaf",
      0.055,
      1.91 - j * 0.153,
      -0.72 + j * 0.118,
      0.324,
      0.477,
      0.32,
      mane,
      "matte",
      0.15,
      1.21,
    );
  b(
    "capsule",
    0.084,
    1.93,
    -0.998,
    0.225,
    0.379,
    0.155,
    mane,
    "matte",
    0.94,
    -0.43,
  );
  b(
    "cone",
    Math.sin(t * 4) * 0.096,
    0.788,
    0.847,
    0.325,
    0.87,
    0.32,
    mane,
    "matte",
    0.22 * Math.sin(t * 4),
    2.66,
  );
  for (const s of sides) {
    b(
      "leaf",
      s * 0.191,
      1.977,
      -0.755,
      0.154,
      0.314,
      0.134,
      bay,
      "skin",
      -0.3 * s,
    );
    b("sphere", s * 0.115, 1.57, -1.29, 0.048, 0.053, 0.035, mane, "skin");
    // The horizontal body capsule shortens along Z in the sleeping pose.
    for (const end of sides) {
      const z = end * 0.425 * (a.sleeping ? 0.66 : 1),
        gait = step * s * end,
        h = 0.12 * Math.max(0, gait),
        dz = gait * 0.166;
      limb(
        "capsule",
        s * 0.213,
        0.4 + h,
        z + dz * 0.5,
        0.24,
        0.64,
        0.26,
        bay,
        "matte",
        0,
        -gait * 0.26,
      );
      limb(
        "cylinder",
        s * 0.213,
        0.1 + h,
        z + dz,
        0.26,
        0.19,
        0.28,
        ink,
        "skin",
      );
    }
  }
  if (a.tamed) {
    b("sphere", 0, 1.18, 0, 0.805, 0.32, 0.836, "#198286");
    b("sphere", 0, 1.286, 0, 0.678, 0.157, 0.677, "#8a412e", "skin");
    for (const s of sides)
      b(
        "torus",
        0.365 * s,
        1.013,
        0,
        0.212,
        0.252,
        0.243,
        "#fdb34a",
        "gloss",
        0,
        0,
        1.571,
      );
  }
}
