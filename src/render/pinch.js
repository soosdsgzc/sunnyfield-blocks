import * as T from "three";

// A small signed-distance sculpt for the holding pose. Produce a watertight
// surface once, then reuse it for every block. Separating *faces* by digit
// keeps the three existing hand meshes and their shared skin and animation.
// Vertices and normals on the seams come from the same interpolated surface.
const h = 0.0126;
const origin = [-0.137, -0.36, -0.205],
  dims = [35, 40, 33],
  stride = [1, dims[0], dims[0] * dims[1]];
const count = stride[2] * dims[2];
const strokes = [
  // tag (arm / fingers / thumb), blend radius, joint coordinates + radii
  [
    0,
    0.02,
    [0.158, -0.272, 0.014, 0.073],
    [0.132, -0.204, 0.011, 0.078],
    [0.102, -0.131, 0.009, 0.076],
  ],
  [
    1,
    0.048,
    [0.096, -0.114, 0.012, 0.074],
    [0.074, -0.079, -0.004, 0.078],
    [0.077, -0.063, -0.034, 0.068],
  ],
  // Curved index on the far side and the curled supporting fingers below.
  [
    1,
    0.024,
    [0.109, -0.07, -0.03, 0.052],
    [0.149, -0.015, -0.053, 0.04],
    [0.155, 0.015, -0.064, 0.037],
    [0.124, 0.051, -0.082, 0.03],
  ],
  [
    1,
    0.012,
    [0.076, -0.086, -0.048, 0.044],
    [0.018, -0.072, -0.071, 0.033],
    [-0.047, -0.07, -0.096, 0.032],
    [-0.077, -0.052, -0.08, 0.025],
  ],
  [
    1,
    0.012,
    [0.053, -0.082, -0.017, 0.042],
    [0.008, -0.082, -0.021, 0.034],
    [-0.055, -0.079, -0.008, 0.031],
    [-0.067, -0.064, 0.0, 0.025],
  ],
  [
    1,
    0.009,
    [0.068, -0.106, 0.019, 0.038],
    [0.035, -0.135, 0.018, 0.026],
    [-0.007, -0.14, 0.009, 0.021],
    [-0.026, -0.134, 0.006, 0.02],
  ],
  [
    2,
    0.043,
    [0.112, -0.156, 0.042, 0.035],
    [0.105, -0.11, 0.058, 0.052],
    [0.081, -0.072, 0.079, 0.054],
  ],
  [
    2,
    0.031,
    [0.091, -0.081, 0.069, 0.052],
    [0.05, -0.051, 0.091, 0.045],
    [0.023, -0.02, 0.104, 0.042],
    [-0.011, 0.003, 0.113, 0.0368],
  ],
];

// A softer closed hand around the grip axis (.37, .93, 0). Its knuckles
// curl separately. The sleeve and the tools keep their existing transforms.
const closed = [
  [
    0,
    0.021,
    [0.036, -0.21, 0.004, 0.07],
    [0.021, -0.151, 0.005, 0.077],
    [0.004, -0.086, -0.008, 0.071],
  ],
  [
    1,
    0.052,
    [0.008, -0.108, -0.009, 0.064],
    [0.038, -0.058, -0.041, 0.064],
    [0.059, -0.016, -0.066, 0.057],
  ],
  [1, 0.032, [0.01, -0.076, -0.046, 0.055], [0.033, 0.016, -0.049, 0.056]],
  [
    1,
    0.016,
    [0.067, -0.012, -0.072, 0.036],
    [0.004, 0.036, -0.079, 0.031],
    [-0.014, 0.045, -0.015, 0.029],
    [-0.001, 0.041, 0.026, 0.026],
    [0.053, 0.019, 0.027, 0.025],
  ],
  [
    1,
    0.013,
    [0.042, -0.055, -0.066, 0.034],
    [-0.021, -0.006, -0.074, 0.031],
    [-0.04, 0.008, -0.027, 0.027],
    [-0.029, 0.0, 0.026, 0.026],
    [0.039, -0.024, 0.028, 0.026],
  ],
  [
    1,
    0.014,
    [0.018, -0.083, -0.062, 0.03],
    [-0.046, -0.048, -0.058, 0.027],
    [-0.061, -0.034, -0.012, 0.026],
    [-0.045, -0.044, 0.028, 0.025],
    [0.017, -0.066, 0.032, 0.026],
  ],
  [
    1,
    0.015,
    [0.012, -0.112, -0.059, 0.024],
    [-0.041, -0.095, -0.052, 0.025],
    [-0.07, -0.08, -0.014, 0.024],
    [-0.054, -0.081, 0.025, 0.022],
    [0.004, -0.102, 0.03, 0.021],
  ],
  [
    2,
    0.026,
    [0.046, -0.097, -0.012, 0.047],
    [0.07, -0.047, 0.008, 0.041],
    [0.075, -0.009, 0.034, 0.034],
  ],
  [
    2,
    0.024,
    [0.078, -0.011, 0.026, 0.033],
    [0.058, 0.023, 0.049, 0.033],
    [0.018, 0.036, 0.064, 0.032],
  ],
];

function stamp(grid, labels, id, k, a, b) {
  const r = Math.max(a[3], b[3]) + k + h * 2;
  const lo = origin.map((o, i) =>
    Math.max(0, Math.floor((Math.min(a[i], b[i]) - o - r) / h)),
  );
  const hi = origin.map((o, i) =>
    Math.min(dims[i] - 1, Math.ceil((Math.max(a[i], b[i]) - o + r) / h)),
  );
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2];
  const mul = 1 / (dx * dx + dy * dy + dz * dz);
  for (let z = lo[2]; z <= hi[2]; z++)
    for (let y = lo[1]; y <= hi[1]; y++)
      for (let x = lo[0]; x <= hi[0]; x++) {
        const i = x + y * stride[1] + z * stride[2];
        const X = x * h + origin[0] - a[0],
          Y = y * h + origin[1] - a[1],
          Z = z * h + origin[2] - a[2];
        const t = Math.min(1, Math.max(0, (X * dx + Y * dy + Z * dz) * mul));
        const u = X - t * dx,
          v = Y - t * dy,
          w = Z - t * dz;
        const d = Math.sqrt(u * u + v * v + w * w) - a[3] - t * (b[3] - a[3]);
        const old = grid[i],
          s = Math.max(0, k - Math.abs(old - d));
        if (d < old) labels[i] = id;
        grid[i] = Math.min(old, d) - (0.25 * s * s) / k;
      }
}

export function pinch(isBrick = true) {
  const grid = new Float32Array(count).fill(1);
  const labels = new Uint8Array(count);
  for (const [id, k, ...joints] of isBrick ? strokes : closed)
    for (let i = 1; i < joints.length; i++)
      stamp(grid, labels, id, i === 1 ? k : k * 0.38, joints[i - 1], joints[i]);
  const corners = Array.from(
    { length: 8 },
    (_, n) => (n & 1) + ((n >> 1) & 1) * stride[1] + (n >> 2) * stride[2],
  );
  const faces = [[], [], []],
    numbers = new Uint32Array(count);
  const positions = [],
    normals = [],
    uv = [];
  const d = new Float32Array(8),
    q = new Float32Array(3);
  for (let z = 0; z < dims[2] - 1; z++)
    for (let y = 0; y < dims[1] - 1; y++)
      for (let x = 0; x < dims[0] - 1; x++) {
        const i = x + y * stride[1] + z * stride[2];
        let mask = 0;
        for (let j = 0; j < 8; j++) {
          d[j] = grid[i + corners[j]];
          if (d[j] < 0) mask |= 1 << j;
        }
        if (mask === 0 || mask === 255) continue;
        let edges = 0;
        q.fill(0);
        for (let k = 0; k < 3; k++) {
          const step = 1 << k;
          for (let j = 0; j < 8; j++) {
            if (j & step) continue;
            const end = j + step;
            if (d[j] < 0 === d[end] < 0) continue;
            const t = d[j] / (d[j] - d[end]);
            q[0] += j & 1;
            q[1] += (j >> 1) & 1;
            q[2] += j >> 2;
            q[k] += t;
            edges++;
          }
        }
        const a = (numbers[i] = positions.length / 3);
        const u = origin[0] + h * (x + q[0] / edges),
          v = origin[1] + h * (y + q[1] / edges),
          w = origin[2] + h * (z + q[2] / edges);
        positions.push(u, v, w);
        uv.push(0.5 + u * 3, 0.5 + v * 3);
        const gx = d[1] + d[3] + d[5] + d[7] - d[0] - d[2] - d[4] - d[6];
        const gy = d[2] + d[3] + d[6] + d[7] - d[0] - d[1] - d[4] - d[5];
        const gz = d[4] + d[5] + d[6] + d[7] - d[0] - d[1] - d[2] - d[3];
        const m = 1 / Math.max(1e-6, Math.hypot(gx, gy, gz));
        normals.push(gx * m, gy * m, gz * m);
        for (let k = 0; k < 3; k++) {
          if (d[0] < 0 === d[1 << k] < 0) continue;
          const r = stride[(k + 1) % 3],
            s = stride[(k + 2) % 3];
          const b = numbers[i - r],
            c = numbers[i - r - s],
            f = numbers[i - s];
          const list = faces[labels[i]];
          if (d[0] < 0) list.push(a, b, c, c, f, a);
          else list.push(a, f, c, c, b, a);
        }
      }
  // Average the normals across the common surface before splitting the
  // index by joint. This removes the little facets where two pads meet.
  for (let pass = 0; pass < (isBrick ? 1 : 2); pass++) {
    const acc = new Float32Array(normals.length);
    for (const f of faces)
      for (let j = 0; j < f.length; j += 3) {
        for (let c = 0; c < 3; c++) {
          const a = f[j + c] * 3,
            b = f[j + ((c + 1) % 3)] * 3;
          for (let k = 0; k < 3; k++) acc[a + k] += normals[b + k];
        }
      }
    for (let j = 0; j < acc.length; j += 3) {
      const x = acc[j] + 3 * normals[j],
        y = acc[j + 1] + 3 * normals[j + 1],
        z = acc[j + 2] + 3 * normals[j + 2];
      const r = 1 / Math.max(0.00001, Math.hypot(x, y, z));
      normals[j] = x * r;
      normals[j + 1] = y * r;
      normals[j + 2] = z * r;
    }
  }
  const xyz = new T.Float32BufferAttribute(positions, 3),
    nrm = new T.Float32BufferAttribute(normals, 3),
    tex = new T.Float32BufferAttribute(uv, 2);
  return faces.map((f) => {
    const g = new T.BufferGeometry();
    g.setAttribute("position", xyz);
    g.setAttribute("normal", nrm);
    g.setAttribute("uv", tex);
    g.setIndex(f);
    return g;
  });
}
