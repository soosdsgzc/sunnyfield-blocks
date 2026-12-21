import { hash } from "./noise.js";
import { CHUNK, HEIGHT, BLOCKS, bid, boxes } from "../data/index.js";
import { pindex } from "./terrain.js";
const faces = [
  {
    n: [1, 0, 0],
    d: 0,
    u: 2,
    v: 1,
    c: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    shade: 0.83,
  },
  {
    n: [-1, 0, 0],
    d: 0,
    u: 2,
    v: 1,
    c: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    shade: 0.77,
  },
  {
    n: [0, 1, 0],
    d: 1,
    u: 0,
    v: 2,
    c: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    shade: 1,
  },
  {
    n: [0, -1, 0],
    d: 1,
    u: 0,
    v: 2,
    c: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    shade: 0.55,
  },
  {
    n: [0, 0, 1],
    d: 2,
    u: 0,
    v: 1,
    c: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    shade: 0.88,
  },
  {
    n: [0, 0, -1],
    d: 2,
    u: 0,
    v: 1,
    c: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    shade: 0.8,
  },
];
const raw = () => ({
  p: [],
  n: [],
  uv: [],
  c: [],
  tile: [],
  hydro: [],
  idx: [],
});
function quad(
  out,
  verts,
  n,
  tile,
  ao = [1, 1, 1, 1],
  w = 1,
  h = 1,
  tints = null,
  water = null,
) {
  const base = out.p.length / 3;
  verts.forEach((p, i) => {
    out.p.push(...p);
    out.n.push(...n);
    out.tile.push(tile);
    out.hydro.push(water?.depths?.[i] ?? water?.depth ?? 0, water?.edge ?? 0);
    const tint = tints?.[i] || [1, 1, 1];
    out.c.push(ao[i] * tint[0], ao[i] * tint[1], ao[i] * tint[2]);
  });
  out.uv.push(0, 0, w, 0, w, h, 0, h);
  if (ao[0] + ao[2] > ao[1] + ao[3])
    out.idx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
  else out.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
export function meshChunk(
  data,
  cx,
  cz,
  region = [0, 0, 0, CHUNK, HEIGHT, CHUNK],
  columnTints = null,
  distant = false,
) {
  const out = [raw(), raw(), raw()],
    dims = [
      region[3] - region[0],
      region[4] - region[1],
      region[5] - region[2],
    ];
  const lights = [];
  const tintAt = (p) => {
    if (!columnTints) return [1, 1, 1];
    const x = Math.max(
        0,
        Math.min(CHUNK + 1, Math.round(p[0] - cx * CHUNK) + 1),
      ),
      z = Math.max(0, Math.min(CHUNK + 1, Math.round(p[2] - cz * CHUNK) + 1)),
      i = (z * (CHUNK + 2) + x) * 3;
    return [columnTints[i], columnTints[i + 1], columnTints[i + 2]];
  };
  let unitFaces = 0,
    quads = 0;
  const get = (x, y, z) =>
    y < 0
      ? 8
      : y >= HEIGHT
        ? 0
        : x < -1 || z < -1 || x > CHUNK || z > CHUNK
          ? 0
          : data[pindex(x + 1, y, z + 1)] || 0;
  const opaque = (c) => {
    const b = BLOCKS[bid(c)];
    return !!b && b.solid && !b.cutout && !b.transparent && !b.shape;
  };
  const visible = (id, other) => {
    if (opaque(other)) return false;
    if (
      id === bid(other) &&
      (id === 35 || BLOCKS[id].transparent || BLOCKS[id].cutout)
    )
      return false;
    return true;
  };
  const worldVertex = (p) => [p[0] + cx * CHUNK, p[1], p[2] + cz * CHUNK];
  // Depth uses quarter blocks; average four columns at each shared water vertex.
  const wet = (x, y, z) => bid(get(x, y, z)) === 35;
  function profile(x, y, z) {
    let depth = 0;
    while (depth < 6 && wet(x, y - depth, z)) depth++;
    return depth;
  }
  function cornerDepth([wx, y, wz]) {
    const x = wx - cx * CHUNK,
      z = wz - cz * CHUNK,
      t = Math.floor(y);
    const a = profile(x, t, z),
      b = profile(x - 1, t, z),
      c = profile(x, t, z - 1),
      d = profile(x - 1, t, z - 1);
    // Dry columns are banks, not zero-depth water. Excluding them prevents
    // a large merged pool from inheriting a false shallow gradient.
    return Math.round(
      (4 * (a + b + c + d)) /
        Math.max(
          1,
          Number(a > 0) + Number(b > 0) + Number(c > 0) + Number(d > 0),
        ),
    );
  }
  // Scan the padded array by axis stride. Enclosed voxels need no temporary
  // vectors. Keep the original AO, winding and greedy mask for visible faces.
  const pad = CHUNK + 2,
    stride = [1, pad * pad, pad];
  const origin = pindex(region[0] + 1, region[1], region[2] + 1);
  for (const f of faces) {
    const delta = stride[f.d] * f.n[f.d];
    const W = dims[f.u],
      H = dims[f.v];
    for (let sliceIndex = 0; sliceIndex < dims[f.d]; sliceIndex++) {
      const mask = new Array(W * H).fill(null);
      for (let v = 0; v < H; v++)
        for (let u = 0; u < W; u++) {
          const index =
            origin +
            sliceIndex * stride[f.d] +
            u * stride[f.u] +
            v * stride[f.v];
          const code = data[index],
            id = bid(code),
            b = BLOCKS[id];
          if (
            !b ||
            b.shape ||
            !visible(id, data[index + delta] ?? (delta < 0 ? 8 : 0))
          )
            continue;
          const p = region.slice(0, 3);
          p[f.d] += sliceIndex;
          p[f.u] += u;
          p[f.v] += v;
          const q = p.map((a, i) => a + f.n[i]);
          let tile = f.n[1] > 0 ? b.top : f.n[1] < 0 ? b.bottom : b.tile;
          if (
            !distant &&
            id === 13 &&
            hash(p[0] + cx * CHUNK, p[2] + cz * CHUNK, p[1] + 713) > 0.982
          )
            tile = 53;
          const leafShade =
            !distant && [13, 14, 53, 54].includes(id)
              ? 0.9 +
                Math.floor(
                  hash(
                    Math.floor((p[0] + cx * CHUNK) / 4),
                    Math.floor((p[2] + cz * CHUNK) / 4),
                    Math.floor(p[1] / 3),
                  ) * 3,
                ) *
                  0.07
              : 1;
          // Reuse the existing canopy shade patches, preserving greedy face merging.
          if (leafShade < 0.95 && tile !== 53 && [13, 14, 53, 54].includes(id))
            tile = id === 13 ? 77 : id === 14 ? 78 : id === 53 ? 79 : 80;
          const ao = distant
            ? [0, 0, 0, 0]
            : f.c.map((c) => {
                const a = q.slice(),
                  d = q.slice(),
                  e = q.slice();
                a[f.u] += c[f.u] ? 1 : -1;
                d[f.v] += c[f.v] ? 1 : -1;
                e[f.u] += c[f.u] ? 1 : -1;
                e[f.v] += c[f.v] ? 1 : -1;
                const s1 = +opaque(get(...a)),
                  s2 = +opaque(get(...d)),
                  corner = +opaque(get(...e));
                return s1 && s2 ? 3 : s1 + s2 + corner;
              });
          // A run can extend along either axis only if its matching edge
          // has identical shading. A non-flat gradient is constant along that run.
          const alongU = ao[0] === ao[1] && ao[2] === ao[3];
          const alongV = ao[0] === ao[3] && ao[1] === ao[2];
          let neighbors = 0,
            depth = 0,
            edge = 0;
          if (id === 35 && f.n[1] === 1) {
            const [x, y, z] = p;
            depth = profile(x, y, z);
            for (const [dx, dz, bit] of [
              [-1, 0, 1],
              [1, 0, 2],
              [0, -1, 4],
              [0, 1, 8],
            ]) {
              const nearby = profile(x + dx, y, z + dz);
              neighbors = neighbors * 8 + (nearby || depth);
              if (BLOCKS[bid(get(x + dx, y, z + dz))]?.solid) edge |= bit;
            }
          } else if (id !== 35 && wet(...q)) {
            let d = 1;
            while (d < 7 && wet(q[0], q[1] + d, q[2])) d++;
            depth = 4 * d;
          } else if (id === 5 && f.n[1] === 1) {
            const [x, y, z] = p;
            if (
              wet(x - 1, y, z) ||
              wet(x + 1, y, z) ||
              wet(x, y, z - 1) ||
              wet(x, y, z + 1)
            )
              edge = 16;
          }
          const key = `${neighbors}.${depth}.${edge}/${id}/${tile}/${leafShade}/${ao.join("")}/${alongU ? "" : u}/${alongV ? "" : v}`;
          mask[v * W + u] = { key, id, tile, ao, p, leafShade, depth, edge };
          unitFaces++;
        }
      for (let v = 0; v < H; v++)
        for (let u = 0; u < W;) {
          const m = mask[v * W + u];
          if (!m) {
            u++;
            continue;
          }
          let w = 1,
            h = 1;
          while (u + w < W && mask[v * W + u + w]?.key === m.key) w++;
          outer: while (v + h < H) {
            for (let j = 0; j < w; j++)
              if (mask[(v + h) * W + u + j]?.key !== m.key) break outer;
            h++;
          }
          const verts = f.c.map((c) => {
            const p = m.p.map(
              (a, i) => a + c[i] * (i === f.u ? w : i === f.v ? h : 1),
            );
            if (m.id === 35 && f.n[1] !== -1 && c[1] === 1) p[1] -= 0.12;
            return worldVertex(p);
          });
          const target = m.id === 35 ? 1 : BLOCKS[m.id].transparent ? 2 : 0;
          quad(
            out[target],
            verts,
            f.n,
            m.tile,
            m.ao.map((a) => [1, 0.79, 0.61, 0.45][a] * f.shade * m.leafShade),
            w,
            h,
            m.id === 1 || [13, 14, 53, 54].includes(m.id)
              ? verts.map(tintAt)
              : null,
            m.id === 35 && m.depth
              ? { depths: verts.map(cornerDepth), edge: m.edge }
              : m,
          );
          quads++;
          for (let j = 0; j < h; j++)
            for (let i = 0; i < w; i++) mask[(v + j) * W + u + i] = null;
          u += w;
        }
    }
  }
  for (let y = region[1]; y < region[4]; y++)
    for (let z = region[2]; z < region[5]; z++)
      for (let x = region[0]; x < region[3]; x++) {
        const code = get(x, y, z),
          id = bid(code),
          b = BLOCKS[id];
        if (id === 18 || id === 130 || id === 131) {
          if (bid(get(x, y - 1, z)) !== id)
            lights.push([
              x + cx * CHUNK + 0.5,
              y + 0.6,
              z + cz * CHUNK + 0.5,
              18,
            ]);
        }
        if (!b?.shape) continue;
        if (id === 34 || b.glow)
          lights.push([
            x + cx * CHUNK + 0.5,
            y + 0.8,
            z + cz * CHUNK + 0.5,
            id,
          ]);
        if (b.shape === "plant") {
          const scale = id === 36 || id === 37 ? 0.7 : 1;
          const h = b.plantHeight || (id === 41 ? 0.55 : 0.92);
          for (const verts of [
            [
              [0.08, 0, 0.08],
              [0.92, 0, 0.92],
              [0.92, h, 0.92],
              [0.08, h, 0.08],
            ],
            [
              [0.92, 0, 0.08],
              [0.08, 0, 0.92],
              [0.08, h, 0.92],
              [0.92, h, 0.08],
            ],
          ]) {
            const p = verts.map((v) =>
              worldVertex([
                x + 0.5 + (v[0] - 0.5) * scale,
                y + v[1] * scale,
                z + 0.5 + (v[2] - 0.5) * scale,
              ]),
            );
            quad(out[0], p, [0, 1, 0], b.tile);
            // Reverse winding without turning the crop upside down.
            quad(
              out[0],
              b.plantHeight || scale < 1
                ? [p[1], p[0], p[3], p[2]]
                : [...p].reverse(),
              [0, 1, 0],
              b.tile,
            );
            quads += 2;
          }
          continue;
        }
        const parts = boxes(code, true);
        for (const box of parts)
          for (const f of faces) {
            const d = f.d,
              side = f.n[d] > 0 ? 1 : 0,
              edge = box[d + 3 * side];
            const covered = (other, plane) =>
              other[d + 3 * (1 - side)] === plane &&
              other[f.u] <= box[f.u] &&
              other[f.v] <= box[f.v] &&
              other[f.u + 3] >= box[f.u + 3] &&
              other[f.v + 3] >= box[f.v + 3];
            if (edge === side) {
              const next = get(x + f.n[0], y + f.n[1], z + f.n[2]);
              if (
                opaque(next) ||
                (BLOCKS[bid(next)]?.shape &&
                  BLOCKS[bid(next)].solid &&
                  boxes(next).some((o) => covered(o, 1 - side)))
              )
                continue;
            } else if (parts.some((o) => o !== box && covered(o, edge)))
              continue;
            const verts = f.c.map((c) =>
              worldVertex([
                x + box[0] + c[0] * (box[3] - box[0]),
                y + box[1] + c[1] * (box[4] - box[1]),
                z + box[2] + c[2] * (box[5] - box[2]),
              ]),
            );
            const tile =
              box[6] ?? (f.n[1] > 0 ? b.top : f.n[1] < 0 ? b.bottom : b.tile);
            quad(out[0], verts, f.n, tile, [
              f.shade,
              f.shade,
              f.shade,
              f.shade,
            ]);
            quads++;
          }
      }
  return {
    lights,
    layers: out.map((a) => ({
      p: new Float32Array(a.p),
      n: new Float32Array(a.n),
      uv: new Float32Array(a.uv),
      c: new Float32Array(a.c),
      tile: new Float32Array(a.tile),
      hydro: new Uint8Array(a.hydro),
      idx: new Uint32Array(a.idx),
    })),
    stats: { unitFaces, quads },
  };
}
