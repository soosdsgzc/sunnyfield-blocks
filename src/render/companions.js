// Every cub uses the same instanced box buffer as the farm animals.
export function companion(a, d, t, draw) {
  const { fur, accent, kind } = d,
    cream = "#fff4dc",
    eye = "#293e4a";
  const flap = Math.sin(t * 7 + a.phase);
  const lift =
    Math.abs(flap) * (a.moving ? 0.12 : 0.018) + (kind === "finch" ? 0.125 : 0);
  function box(x, y, z, sx, sy, sz, c) {
    draw(a, x, y + lift, z, sx, sy, sz, c);
  }
  if (kind === "panda") {
    for (const s of [-1, 1]) {
      box(s * 0.25, 0.935, -0.29, 0.18, 0.19, 0.17, accent);
      box(s * 0.16, 0.68, -0.544, 0.235, 0.2, 0.035, cream);
    }
    for (let i = 0; i < 5; i++)
      box(
        0.28,
        0.4 + i * 0.11,
        0.48 + i * 0.07,
        0.24,
        0.15,
        0.18,
        i % 2 ? cream : accent,
      );
  }
  box(0, 0.4, 0.08, 0.57, 0.48, 0.69, fur);
  box(0, 0.64, -0.28, 0.63, 0.51, 0.5, fur);
  box(0, 0.53, -0.54, 0.37, 0.16, 0.06, cream);
  box(0, 0.57, -0.58, 0.095, 0.075, 0.07, kind === "finch" ? "#ffa23c" : eye);
  for (const s of [-1, 1]) {
    if (kind === "drake") {
      box(0.31 * s, 0.78, -0.2, 0.17, 0.09, 0.15, accent);
      box(0.403 * s, 0.85, -0.16, 0.1, 0.14, 0.11, "#ffe394");
    }
    box(0.166 * s, 0.695, -0.542, 0.085, 0.13, 0.045, eye);
    box(0.161 * s, 0.727, -0.57, 0.036, 0.04, 0.015, "#fffefa");
    box(0.236 * s, 0.588, -0.544, 0.1, 0.055, 0.04, "#ff9984");
    for (const z of [-0.12, 0.28])
      box(
        0.185 * s,
        0.145 + flap * (z < 0 ? 1 : -1) * s * (a.moving ? 0.053 : 0),
        z,
        0.17,
        0.225,
        0.18,
        accent,
      );
    if (kind === "bunny" || kind === "fennec") {
      const tall = kind === "bunny";
      if (!tall) {
        box(0.228 * s, 1.14, -0.251, 0.145, 0.105, 0.152, accent);
        box(0.276 * s, 0.755, -0.558, 0.062, 0.11, 0.041, accent);
        box(0.224 * s, 0.545, -0.547, 0.18, 0.08, 0.052, cream);
      }
      box(
        0.195 * s,
        0.98,
        -0.25,
        tall ? 0.146 : 0.23,
        tall ? 0.43 : 0.31,
        0.15,
        fur,
      );
      box(
        0.195 * s,
        1,
        -0.334,
        tall ? 0.077 : 0.133,
        tall ? 0.29 : 0.19,
        0.025,
        "#f49386",
      );
    } else if (kind === "fawn") {
      box(0.33 * s, 0.86, -0.23, 0.22, 0.12, 0.15, accent);
      box(0.18 * s, 1, -0.25, 0.083, 0.32, 0.096, "#be8353");
      box(0.25 * s, 1.06, -0.25, 0.2, 0.085, 0.09, "#e7ad65");
      box(0.293 * s, 0.48, 0.24, 0.03, 0.1, 0.1, cream);
    } else {
      box(0.34 * s, 0.5 + flap * 0.05, 0.13, 0.15, 0.33, 0.45, accent);
      box(0.45 * s, 0.6 + flap * 0.09, 0.24, 0.12, 0.22, 0.28, d.color);
      box(
        0.16 * s,
        0.91,
        -0.27,
        0.12,
        0.22,
        0.15,
        kind === "drake" ? "#ffe393" : "#ee8644",
      );
    }
  }
  if (kind === "fennec" || kind === "drake") {
    box(0, 0.52, 0.51, 0.24, 0.26, 0.39, accent);
    box(0.055 * flap, 0.7, 0.69, 0.25, 0.32, 0.23, cream);
  } else box(0, 0.48, 0.46, 0.2, 0.22, 0.2, cream);
  if (kind === "finch") box(0, 0.57, -0.61, 0.23, 0.115, 0.18, "#ffc255");
  if (kind === "finch") {
    box(0, 0.98, -0.24, 0.11, 0.22, 0.09, "#ffbf3d");
    box(0, 0.8, -0.544, 0.12, 0.055, 0.041, cream);
  }
  if (a.tamed) {
    box(0, 0.328, -0.344, 0.46, 0.095, 0.07, "#de5650");
    box(0, 0.284, -0.389, 0.102, 0.11, 0.05, "#ffd660");
    box(0, 0.45, -0.193, 0.615, 0.097, 0.37, "#e94f40");
    box(0.31, 0.44, -0.27, 0.065, 0.15, 0.12, "#ffd050");
  }
}
