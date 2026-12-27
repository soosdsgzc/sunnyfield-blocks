import { quadSpheres } from "./sight-window.js";
import { BackSide } from "three";
// A camera anywhere in a 16 x 8 x 16 cell sees the same subset of axis
// directions on a distant chunk. Never discard a face it might see.
// Keep back faces in the tail for the sun, which views the scene independently.
export function prepareFacing(m) {
  const g = m.geometry,
    state = m.userData;
  state.source = g.index.array.slice();
  state.groups = new Uint8Array(g.index.count / 6);
  m.onBeforeShadow = (_r, _m, _c, _s, _g, depth) => {
    if (depth.side === BackSide) g.setDrawRange(state.sunStart, state.sunCount);
    else g.setDrawRange(0, state.fullCount);
  };
  m.onAfterShadow = () => g.setDrawRange(0, state.frontCount);
}
export function filterFacing(m, count, dx, dz, y0, sunX, window, bounds) {
  const g = m.geometry,
    state = m.userData;
  const planes = window?.region(bounds) ?? 0;
  const batch = planes <= 0 ? planes : window.epoch;
  const key = count + "/" + dx + "/" + dz + "/" + y0 + "/" + sunX + "/" + batch;
  if (key === state.directionKey) return;
  state.directionKey = key;
  const source = state.source,
    dst = g.index.array,
    n = g.attributes.normal.array,
    p = g.attributes.position.array;
  // Three's PCF pass for opaque terrain renders back faces. Its directional
  // light is always above and south of the target. Only X changes sign.
  // Order the indices as camera-only, shared, sun-only, then neither.
  const sizes = [0, 0, 0, 0];
  if (planes > 0 && !state.spheres) state.spheres = quadSpheres(p, source);
  for (let i = 0; i < count; i += 6) {
    // Every quad uses four consecutive vertices and starts with vertex 0.
    const a = source[i] * 3;
    let hidden = n[a] * dx < 0 || n[a + 2] * dz < 0;
    let forSun = n[a] * sunX + n[a + 2] <= 0;
    if (n[a + 1]) {
      const y = p[a + 1];
      // Crossed plants use a synthetic up normal for lighting only.
      const flat = y === p[a + 4] && y === p[a + 7] && y === p[a + 10];
      forSun = !flat || n[a + 1] < 0;
      hidden = flat && (n[a + 1] > 0 ? y > y0 + 8 : y < y0);
    }
    if (!hidden && planes)
      hidden = planes < 0 || window.hidden(state.spheres, (i / 6) * 4, planes);
    const group = hidden ? (forSun ? 2 : 3) : forSun ? 1 : 0;
    state.groups[i / 6] = group;
    sizes[group] += 6;
  }
  state.fullCount = count;
  state.sunStart = sizes[0];
  state.sunCount = sizes[1] + sizes[2];
  state.frontCount = sizes[0] + sizes[1];
  const offsets = [0, sizes[0], state.frontCount, count - sizes[3]];
  for (let i = 0; i < count; i += 6) {
    const group = state.groups[i / 6],
      write = offsets[group];
    for (let j = 0; j < 6; j++) dst[write + j] = source[i + j];
    offsets[group] += 6;
  }
  g.setDrawRange(0, state.frontCount);
  g.index.needsUpdate = true;
}
