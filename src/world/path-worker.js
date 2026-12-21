// The worker keeps the nearby collision data only while guiding the player.
const chunks = new Map();
self.onmessage = ({ data: { add, keep, start, goal, solid, job } }) => {
  for (const k of chunks.keys()) if (!keep.includes(k)) chunks.delete(k);
  for (const [k, data] of add) chunks.set(k, data);
  function cell(x, y, z) {
    const data = chunks.get(Math.floor(x / 16) + "," + Math.floor(z / 16));
    if (!data || y < 0 || y > 127) return -1;
    const id = data[y * 256 + (z & 15) * 16 + (x & 15)] & 255;
    return id === 35 ? 2 : solid[id] ? 1 : 0;
  }
  function walk(x, y, z) {
    return cell(x, y - 1, z) === 1 && !cell(x, y, z) && !cell(x, y + 1, z);
  }
  let [sx, sy, sz] = start;
  for (const dy of [0, -1, 1, -2, -3])
    if (walk(sx, sy + dy, sz)) {
      sy += dy;
      break;
    }
  const queue = [{ x: sx, y: sy, z: sz }],
    seen = new Set([sx + "|" + sy + "|" + sz]);
  const gap = ({ x, y, z }) =>
    Math.hypot(goal.x - x, goal.z - z, goal.y == null ? 0 : goal.y - y);
  let best = queue[0];
  for (let i = 0; i < queue.length && i < 12500; i++) {
    const u = queue[i];
    if (gap(u) < gap(best)) best = u;
    if (gap(best) < 1.2) break;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = u.x + dx,
        z = u.z + dz;
      for (const dy of [0, 1, -1]) {
        const y = u.y + dy,
          k = x + "|" + y + "|" + z;
        if (!walk(x, y, z)) continue;
        if (
          (dy === 1 && cell(u.x, u.y + 2, u.z)) ||
          (dy === -1 && cell(x, u.y + 1, z))
        )
          continue;
        if (!seen.has(k)) {
          queue.push({ x, y, z, prev: u });
          seen.add(k);
        }
        break;
      }
    }
  }
  const path = [];
  for (let u = best; u.prev; u = u.prev)
    path.push({ x: u.x + 0.5, y: u.y, z: u.z + 0.5 });
  self.postMessage({
    job,
    path: path.reverse(),
    blocked: gap(best) > 2 && (!path.length || gap(queue[0]) < 18),
  });
};
