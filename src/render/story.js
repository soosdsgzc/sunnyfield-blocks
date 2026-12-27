import { storySites } from "../world/isles.js";
import { sculpt, eyes, sides, milk, ink, honey } from "./sculpt-pool.js";

// Both figures face the existing music box on the south side of each shrine.
// They are visual actors. The original trigger, terrain and rewards are untouched.
function antlerKing(a, t, pool, contacts) {
  const b = sculpt(pool, a),
    breath = 0.043 * Math.sin(t * 2.1),
    fur = "#b96036",
    amber = "#ffb751",
    tawny = "#e98c4a",
    mint = "#22897d";
  contacts.add(a, 3.6, 0.68);
  b("sphere", 0, 1.59 + breath, 0.61, 2.48, 1.99, 3.14, fur);
  b("sphere", 0, 1.54 + breath, 0.27, 2.18, 1.79, 2.82, "#ffdb99", "skin");
  b("sphere", 0, 1.93, 2.14, 0.65, 0.73, 0.63, milk);
  for (const s of sides) {
    for (const z of [-0.46, 1.48]) {
      b("capsule", s * 0.727, 0.74, z, 0.621, 1.32, 0.69, tawny);
      b("sphere", s * 0.727, 0.203, z, 0.663, 0.423, 0.773, "#563435", "gloss");
      b("cylinder", s * 0.727, 0.407, z, 0.633, 0.104, 0.675, amber);
    }
    for (let i = 0; i < 3; i++)
      b(
        "sphere",
        s * 1.116,
        1.731 + breath + 0.156 * (i % 2),
        0.488 + i * 0.317,
        0.25,
        0.174,
        0.169,
        "#ffe7ac",
        "skin",
      );
  }
  const Y = 2.815 + breath;
  b("sphere", 0, Y, -0.758, 2.731, 2.127, 2.031, tawny);
  b("sphere", 0, Y - 0.484, -1.518, 1.731, 0.919, 0.857, milk, "skin");
  b("sphere", 0, Y - 0.315, -1.963, 0.526, 0.269, 0.198, ink, "gloss");
  b("sphere", 0, Y - 0.607, -1.944, 0.213, 0.065, 0.06, "#874637", "skin");
  b(
    "torus",
    0,
    Y - 0.962,
    -0.676,
    2.5,
    2.24,
    1.59,
    mint,
    "matte",
    0,
    Math.PI / 2,
  );
  b("sphere", 0, Y - 1.168, -1.865, 0.361, 0.392, 0.367, honey, "gloss");
  b("crystal", 0, Y - 1.169, -2.041, 0.132, 0.168, 0.08, "#fff4bb", "emissive");
  for (const s of sides) {
    b(
      "sphere",
      s * 1.286,
      Y + 0.544,
      -0.734,
      0.991,
      0.536,
      0.49,
      fur,
      "matte",
      s * 0.52,
    );
    b(
      "sphere",
      s * 1.335,
      Y + 0.544,
      -0.906,
      0.688,
      0.301,
      0.203,
      "#ffb399",
      "skin",
      s * 0.52,
    );
    b(
      "sphere",
      s * 0.932,
      Y - 0.245,
      -1.474,
      0.393,
      0.173,
      0.149,
      "#ff8d75",
      "skin",
      s * 0.18,
    );
    b(
      "capsule",
      s * 0.706,
      Y + 0.364,
      -1.558,
      0.103,
      0.373,
      0.083,
      milk,
      "matte",
      s * 1.36,
    );
    // Jointed rounded antlers with pale tips.
    b(
      "capsule",
      s * 0.948,
      Y + 1.021,
      -0.542,
      0.321,
      1.257,
      0.314,
      honey,
      "gloss",
      -s * 0.449,
    );
    b(
      "capsule",
      s * 1.415,
      Y + 1.409,
      -0.538,
      0.265,
      1.132,
      0.268,
      honey,
      "gloss",
      -s * 1.039,
    );
    for (const [x, y, h] of [
      [1.152, 1.7, 0.66],
      [1.841, 1.966, 0.778],
      [1.572, 1.785, 0.472],
    ]) {
      b(
        "capsule",
        s * x,
        Y + y,
        -0.54,
        0.214,
        h,
        0.21,
        amber,
        "gloss",
        -s * 0.21,
      );
      b(
        "sphere",
        s * (x + 0.063),
        Y + y + 0.38 * h,
        -0.538,
        0.221,
        0.216,
        0.224,
        "#ffe893",
        "skin",
      );
    }
  }
  eyes(b, Y + 0.032, -1.642, 0.611, 0.298, Math.sin(t * 1.78) > 0.997);
  for (let i = -1; i <= 1; i++)
    b(
      "leaf",
      i * 0.269,
      Y + 0.833,
      -1.433,
      0.433,
      i ? 0.519 : 0.766,
      0.253,
      i ? "#ffd36d" : mint,
      "skin",
      -i * 0.789,
    );
  b("crystal", 0, Y + 0.53, -1.662, 0.218, 0.344, 0.153, honey, "emissive");
}
function rayQueen(a, t, pool, contacts) {
  const b = sculpt(pool, a),
    sea = "#159bb6",
    aqua = "#61dfcc",
    berry = "#f3906d",
    pulse = Math.sin(t * 1.57);
  contacts.add(a, 4.6, 0.49);
  b("sphere", 0, 0.38, 0, 3.55, 1.367, 2.852, sea, "skin");
  b("sphere", 0, 0.049, -0.221, 3.188, 0.802, 2.573, "#cef9dd", "skin");
  for (const s of sides) {
    const angle = 0.297 * pulse,
      rise = Math.sin(angle),
      reach = Math.cos(angle);
    b(
      "fin",
      s * (0.975 + 1.542 * reach),
      0.348 + 1.542 * rise,
      0.171,
      0.547,
      3.731,
      2.502,
      sea,
      "skin",
      -s * (Math.PI / 2 - angle),
    );
    b(
      "fin",
      s * (0.98 + 1.53 * reach),
      0.205 + 1.53 * rise,
      0.156,
      0.433,
      3.638,
      2.405,
      aqua,
      "skin",
      -s * (Math.PI / 2 - angle),
    );
    b(
      "fin",
      s * (0.98 + 3.184 * reach),
      0.355 + 3.184 * rise,
      0.728,
      0.194,
      0.822,
      0.617,
      berry,
      "skin",
      -s * (1.416 - angle),
    );
    for (let i = 0; i < 4; i++) {
      let d = 0.872 + 0.485 * i;
      b(
        "sphere",
        s * (0.975 + d * reach),
        0.624 + d * rise - i * 0.046,
        -0.72 + i * 0.208,
        0.193 - i * 0.017,
        0.106,
        0.177,
        milk,
        "skin",
      );
    }
    b(
      "capsule",
      s * 1.305,
      0.186,
      -1.004,
      0.434,
      1.102,
      0.398,
      aqua,
      "skin",
      -s * 0.27,
      -1.21,
    );
    b("sphere", s * 1.073, 0.258, -1.109, 0.372, 0.135, 0.094, berry, "skin");
  }
  eyes(b, 0.524, -1.284, 0.807, 0.299, Math.cos(t * 1.5) > 0.997);
  b("sphere", 0, 0.226, -1.489, 0.299, 0.063, 0.042, ink, "gloss");
  for (let k = -1; k <= 1; k++)
    b(
      "crystal",
      k * 0.325,
      1.132 + (k ? 0 : 0.134),
      -0.249,
      0.319,
      k ? 0.531 : 0.923,
      0.254,
      k ? honey : "#fff49b",
      k ? "gloss" : "emissive",
      -k * 0.335,
    );
  for (let j = 0; j < 10; j++) {
    const u = j / 9,
      w = 0.313 - 0.186 * u;
    b(
      "sphere",
      0.492 * u * Math.sin(t * 2.28 - j * 0.498),
      0.406 + 0.206 * u * Math.cos(t * 2 - j * 0.529),
      1.185 + j * 0.362,
      w,
      w,
      0.613,
      j === 9 ? honey : sea,
      "skin",
    );
  }
}
function shoal(site, t, pool) {
  for (let j = 0; j < 9; j++) {
    const turn = t * 0.383 + (j * 2 * Math.PI) / 9,
      radius = 4.67 + (j % 3) * 0.593;
    const f = {
      x: site.x + 0.5 + Math.sin(turn) * radius,
      z: site.z - 0.5 + Math.cos(turn) * radius,
      y: site.y + 2.45 + (j % 5) * 0.69 + 0.29 * Math.sin(t * 1.797 + j),
      yaw: turn - Math.PI / 2,
    };
    const b = sculpt(pool, f),
      col = ["#ff9b53", "#ffdf82", "#7bd7ee"][j % 3],
      flick = Math.sin(t * 7 + j) * 0.425;
    b("sphere", 0, 0, 0, 0.331, 0.413, 0.782, col, "skin");
    b("sphere", 0, -0.069, -0.066, 0.319, 0.29, 0.626, milk, "skin");
    for (const s of sides) {
      b(
        "leaf",
        0.158 * flick,
        s * 0.111,
        0.415,
        0.239,
        0.337,
        0.087,
        "#fb855b",
        "matte",
        0,
        s * 0.69,
        Math.PI / 2 + flick,
      );
      b("sphere", s * 0.138, 0.044, -0.189, 0.063, 0.079, 0.087, ink, "gloss");
    }
  }
}
export function drawStory(g, pool, contacts) {
  if (!g?.generation.coast) return;
  const t = g.elapsed,
    p = g.player.p;
  for (const site of storySites) {
    if (Math.hypot(p.x - site.x, p.z - site.z) > 46) continue;
    const reef = site.region === "reef",
      a = {
        x: site.x + 0.5,
        z: site.z - 1.5,
        y: site.y + (reef ? 3.173 + 0.278 * Math.sin(t * 1.57) : 1.01),
        yaw: Math.PI + 0.059 * Math.sin(t * 0.864),
      };
    if (reef) {
      rayQueen(a, t, pool, contacts);
      shoal(site, t, pool);
    } else antlerKing(a, t, pool, contacts);
  }
}
