// Give stock village roofs a wooden finish without replacing a block.
// Only touch the render buffers. Check the *whole* greedy face, so an
// adjoining piece built by a child keeps its own original material.
export function veneer(v, result, key) {
  const a = result.layers[0];
  if (!a?.tile?.length) return;
  const w = v.storyGame?.world;
  const { p, tile, n } = a;
  let near;
  for (let i = 0; i < tile.length; i += 4) {
    const original = tile[i];
    if (original !== 92 && original !== 95) continue;
    const j = i * 3;
    const x = Math.floor(0.5 * (p[j] + p[j + 6]) - 0.1 * n[j]),
      y = Math.floor(0.5 * (p[j + 1] + p[j + 7]) - 0.1 * n[j + 1]),
      z = Math.floor(0.5 * (p[j + 2] + p[j + 8]) - 0.1 * n[j + 2]);
    if (!near) {
      near = [];
      for (const f of result.features ?? w?.features?.values() ?? []) {
        if (
          f.type === "village" &&
          f.biome !== "desert" &&
          f.houses &&
          Math.abs(f.x - x) <= 49 &&
          Math.abs(f.z - z) <= 49
        )
          near.push(f);
      }
      if (!near.length) return;
    }
    for (const f of near) {
      if (y < f.y + 5 || y > f.y + 8) continue;
      const house = f.houses.find(
        (h) =>
          Math.abs(x - h.x) <= 4 &&
          Math.abs(z - h.z) <= 4 &&
          original === (h.variant === 2 ? 95 : 92) &&
          y === f.y + 5 + Math.max(0, 3 - Math.abs(h.x - x)),
      );
      if (!house) continue;
      const lo = [],
        hi = [];
      for (let k = 0; k < 3; k++) {
        const a = p[j + k],
          b = p[j + 6 + k],
          inset = 0.09 * n[j + k];
        lo.push(Math.floor(Math.min(a, b) - inset + 0.001));
        hi.push(Math.floor(Math.max(a, b) - inset - 0.001));
      }
      if (
        lo[0] < house.x - 4 ||
        hi[0] > house.x + 4 ||
        lo[2] < house.z - 4 ||
        hi[2] > house.z + 4 ||
        lo[1] !== hi[1]
      )
        continue;
      const edits = w?.byChunk?.get(key);
      if (edits?.size) {
        let built = false;
        for (let px = lo[0]; px <= hi[0] && !built; px++)
          for (let pz = lo[2]; pz <= hi[2]; pz++)
            if (edits.has(`${px},${y},${pz}`)) {
              built = true;
              break;
            }
        if (built) continue;
      }
      tile.fill(11, i, i + 4);
      break;
    }
  }
}
