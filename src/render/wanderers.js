import { sculpt, eyes, sides, ink, honey, milk } from "./sculpt-pool.js";
// Local animation never changes the simulation's position, reach or attack clock.
export function wanderer(v, m, t) {
  const wind = m.state === "windup",
    rush = m.state === "chase",
    u = Math.sin(t * (rush ? 11 : 6) + (m.phase || 0)),
    step = m.moving ? u : 0;
  const jump =
    m.kind === "jelly"
      ? wind
        ? 0
        : m.state === "recover"
          ? 0.19 * Math.max(0, 1 - m.stateTime * 4)
          : Math.abs(step) * 0.14
      : 0.046 * Math.abs(step);
  const p = { ...m, y: m.y + jump };
  const part = sculpt(v.sculpt, p),
    compress = wind ? 0.92 : 1 + 0.018 * u;
  const b = (shape, x, y, z, w, h, d, ...rest) =>
    part(shape, x, y * compress, z, w, h * compress, d, ...rest);
  v.contacts.add(p, m.kind === "guardian" ? 1 : 0.87);
  switch (m.kind) {
    case "jelly": {
      const width = wind ? 1.22 : 1 - jump * 0.48,
        height = wind ? 0.74 : 1 + jump * 1.12;
      part(
        "sphere",
        0,
        0.21 * height,
        0,
        0.935 * width,
        0.384 * height,
        0.889 * width,
        "#61bff5",
        "translucent",
      );
      part(
        "dome",
        0,
        0.549 * height,
        0,
        0.953 * width,
        0.78 * height,
        0.918 * width,
        "#85d6ff",
        "translucent",
      );
      part(
        "crystal",
        0,
        (0.342 + 0.047 * u) * height,
        -0.292,
        0.207,
        0.264,
        0.237,
        "#ffae31",
        "emissive",
        0.19 * u,
        0,
        t,
      );
      part(
        "sphere",
        -0.18,
        0.792 * height,
        -0.264 * width,
        0.149,
        0.066,
        0.071,
        "#eefcff",
        "skin",
        0.35,
      );
      eyes(part, 0.541 * height, -0.411 * width, 0.171 * width, 0.088);
      break;
    }
    case "puff": {
      const da = 0.067 * u;
      b("sphere", da, 0.487, 0, 0.774, 0.762, 0.693, "#b4efdf");
      for (const s of sides) {
        for (const k of sides)
          b(
            "sphere",
            s * 0.256 + da,
            0.482 + 0.133 * k,
            0.02,
            0.435,
            0.47,
            0.52,
            "#8edfcc",
          );
        b(
          "capsule",
          s * 0.44 + da,
          0.462,
          0.006,
          0.198,
          0.455,
          0.216,
          "#55b5b6",
          "matte",
          s * (0.22 + 0.172 * Math.sin(6 * t - 0.58)),
        );
        b(
          "sphere",
          s * 0.188,
          0.118,
          -0.056 + 0.074 * s * step,
          0.246,
          0.21,
          0.309,
          "#4ca19f",
        );
        b(
          "sphere",
          da + 0.212 * s,
          0.408,
          -0.313,
          0.103,
          0.055,
          0.041,
          "#ff958e",
          "skin",
        );
      }
      b("sphere", da, 0.497, -0.222, 0.586, 0.458, 0.304, milk, "skin");
      eyes(b, 0.506, -0.365, 0.112, 0.072);
      break;
    }
    case "bramble": {
      b(
        "sphere",
        0,
        0.541,
        -0.055,
        0.774,
        0.787,
        0.76,
        "#f9893e",
        "gloss",
        0.21 * u,
        rush ? -0.36 : 0,
      );
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + 0.127 * u,
          r = wind ? 0.482 : 0.429;
        b(
          "cone",
          r * Math.sin(a),
          0.541 + r * Math.cos(a),
          0.018,
          0.161,
          wind ? 0.341 : 0.26,
          0.182,
          "#a95a2c",
          "matte",
          -a,
        );
      }
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047;
        b(
          "leaf",
          0.326 * Math.sin(a),
          0.293,
          0.326 * Math.cos(a),
          0.245,
          0.355,
          0.103,
          i % 2 ? "#aaca43" : "#67a448",
          "matte",
          0,
          2.39,
          a,
        );
      }
      b("sphere", 0, 0.534, -0.353, 0.574, 0.421, 0.169, "#ffdc90", "skin");
      for (const s of sides)
        b(
          "sphere",
          s * 0.226,
          0.511,
          -0.412,
          0.091,
          0.052,
          0.038,
          "#ff8978",
          "skin",
        );
      eyes(b, 0.59, -0.432, 0.131, 0.088);
      b("sphere", 0, 0.473, -0.429, 0.121, 0.091, 0.071, honey, "skin");
      for (const s of sides)
        b(
          "sphere",
          s * 0.154,
          0.106,
          0.077 * s * step,
          0.223,
          0.2,
          0.298,
          "#764828",
        );
      break;
    }
    case "tuft": {
      const h = rush ? 0.509 : 0.622;
      b("sphere", 0, 0.525, 0.076, 0.823, 0.739, 0.894, "#c18ceb");
      for (let j = 0; j < 7; j++) {
        const a = (j * Math.PI * 2) / 7;
        b(
          "sphere",
          0.298 * Math.cos(a),
          0.56 + 0.254 * Math.sin(a),
          -0.099,
          0.284,
          0.25,
          0.342,
          j % 2 ? "#bf8ee7" : "#ce9cf4",
        );
      }
      b(
        "sphere",
        0,
        h,
        -0.296,
        0.604,
        0.556,
        0.505,
        "#e4bdfe",
        "matte",
        0,
        rush ? -0.42 : 0,
      );
      for (const s of sides) {
        const flick = -s * (0.396 + 0.076 * u + (wind ? 0.235 : 0));
        b(
          "leaf",
          s * 0.205,
          h + 0.253,
          -0.316,
          0.271,
          0.442,
          0.134,
          "#995dcd",
          "matte",
          flick,
          -0.38,
        );
        b(
          "leaf",
          s * 0.207,
          h + 0.249,
          -0.373,
          0.15,
          0.31,
          0.073,
          "#ffbbdf",
          "skin",
          flick,
          -0.38,
        );
        b(
          "sphere",
          s * 0.177,
          h - 0.063,
          -0.501,
          0.113,
          0.063,
          0.057,
          "#ff9ac0",
          "skin",
        );
        for (const z of [-0.17, 0.29])
          b(
            "capsule",
            s * 0.197,
            0.16,
            z + step * 0.09 * s,
            0.178,
            0.31,
            0.185,
            "#663674",
            "matte",
            0,
            0.3 * step * s * Math.sign(z),
          );
      }
      b(
        "sphere",
        0.072 * Math.sin(17 * t),
        0.621,
        0.531,
        0.253,
        0.254,
        0.275,
        milk,
      );
      eyes(b, h, -0.537, 0.117, 0.075);
      b(
        "sphere",
        0,
        h - 0.049,
        -0.547,
        0.052,
        0.046,
        0.034,
        "#663674",
        "gloss",
      );
      break;
    }
    case "sprout": {
      b("sphere", 0, 0.442, 0, 0.63, 0.612, 0.51, "#7db84c");
      b("sphere", 0, 0.764, -0.016, 0.539, 0.52, 0.474, "#cfe66a", "skin");
      for (const s of sides) {
        b(
          "leaf",
          s * 0.159,
          1.073,
          0,
          0.219,
          0.468,
          0.102,
          s < 0 ? "#53ad4d" : "#80c442",
          "matte",
          -s * 1.047 + 0.182 * u,
        );
        b(
          "capsule",
          s * 0.298,
          0.464,
          -0.068,
          0.135,
          0.259,
          0.17,
          "#519753",
          "matte",
          s * 0.643,
          step * s * 0.42,
        );
        b(
          "sphere",
          s * 0.126,
          0.109,
          0.063 * s * step,
          0.191,
          0.215,
          0.265,
          "#815235",
        );
      }
      eyes(b, 0.753, -0.236, 0.096, 0.067);
      b("sphere", 0, 0.438, -0.234, 0.096, 0.097, 0.062, honey, "skin");
      break;
    }
    // The original save key for the woodling is "guardian".
    case "guardian":
    case "woodling": {
      b("cylinder", 0, 0.89, 0, 0.612, 0.926, 0.533, "#aa6438");
      b("cylinder", 0, 1.431, 0, 0.703, 0.574, 0.592, "#ca814b");
      b("sphere", 0, 1.701, 0, 0.718, 0.192, 0.601, "#76ae48");
      b(
        "crystal",
        0,
        0.884,
        -0.287,
        0.253,
        0.315,
        0.143,
        wind ? "#fff69e" : "#ff8422",
        "emissive",
        0,
        0,
        0.28 * u,
      );
      for (const s of sides) {
        const a = wind ? 2.649 : 0.42 + s * step * 0.36;
        b(
          "capsule",
          s * 0.424,
          1.119 - 0.299 * Math.cos(a),
          -0.299 * Math.sin(a),
          0.25,
          0.803,
          0.269,
          "#81452b",
          "matte",
          0,
          a,
        );
        b("sphere", s * 0.368, 1.186, 0, 0.341, 0.306, 0.34, "#658f35");
        b(
          "capsule",
          s * 0.156,
          0.271,
          0.092 * step * s,
          0.212,
          0.53,
          0.249,
          "#6f4637",
          "matte",
          0,
          step * s * 0.274,
        );
        b(
          "leaf",
          s * 0.156,
          1.769,
          0,
          0.134,
          0.26,
          0.081,
          "#a5cd55",
          "matte",
          -0.782 * s,
        );
      }
      eyes(b, 1.423, -0.29, 0.144, 0.1);
      break;
    }
  }
}
