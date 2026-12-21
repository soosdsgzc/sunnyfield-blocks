import { BLOCKS, bid } from "../data/blocks.js";
import { CHUNK } from "../data/constants.js";
// A plane may occlude only when every cell is a full opaque cube. This
// includes the halo so even a shaft at a chunk seam breaks the proof.
export const cuts = [66, 64, 52, 28];
export function splitLayers(mesh, data) {
  const stride = (CHUNK + 2) ** 2;
  let mask = 0;
  for (let i = 0; i < cuts.length; i++) {
    const y = cuts[i];
    if (
      data.subarray(y * stride, (y + 1) * stride).every((c) => {
        const b = BLOCKS[bid(c)];
        return b?.solid && !b.shape && !b.transparent && !b.cutout;
      })
    )
      mask |= 1 << i;
  }
  mesh.cover = mask;
  mesh.ranges = mesh.layers.map((layer) => {
    const p = layer.p,
      idx = layer.idx,
      ends = Array(cuts.length).fill(0);
    if (!mask || !idx.length) return ends;
    // Stable partition of whole quads. Long walls straddling a cut stay in front.
    const band = new Uint8Array(idx.length / 6),
      counts = Array(cuts.length + 1).fill(0);
    for (let q = 0; q < band.length; q++) {
      const a = q * 12 + 1,
        h = Math.max(p[a], p[a + 3], p[a + 6], p[a + 9]);
      let i = 0;
      while (i < cuts.length && h <= cuts[i]) i++;
      band[q] = i;
      counts[i] += 6;
    }
    const starts = [0];
    for (let i = 0; i < cuts.length; i++)
      ends[i] = starts[i + 1] = starts[i] + counts[i];
    const result = new Uint32Array(idx.length);
    for (let q = 0; q < band.length; q++) {
      const i = band[q];
      for (let k = 0; k < 6; k++) result[starts[i]++] = idx[q * 6 + k];
    }
    layer.idx = result;
    return ends;
  });
}
// Intersect cover masks over the camera-to-chunk rectangle. A line of sight
// from the camera to any vertex in the target stays inside that rectangle.
export function sharedCover(chunks, x, z, cx, cz, active) {
  let mask = active;
  for (let i = Math.min(x, cx); mask && i <= Math.max(x, cx); i++)
    for (let j = Math.min(z, cz); mask && j <= Math.max(z, cz); j++)
      mask &= chunks.get(i + "," + j)?.cover || 0;
  return mask;
}
