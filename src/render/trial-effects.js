import { guardWindow } from "../game/trial-rules.js";
import { palette } from "./guardian-rig.js";

// Outer rim is always the actual contact radius. Inner ripple reaches it on
// the exact simulation tick that applies the move. No independent timers.
export function drawMarks(v, g, f) {
  let n = 0;
  const released = f.state === "cast",
    u = released ? 1 : 1 - f.left / f.duration;
  const fade = released ? f.left / 0.36 : 1;
  const [coat, cream, accent] = palette[f.i];
  const gold = f.left <= guardWindow(g) ? "#ffed70" : "#ffad45";
  function ring(p, r, color, dy = 0) {
    v.d.position.set(p.x, p.y + dy, p.z);
    v.d.rotation.set(-Math.PI / 2, 0, 0);
    v.d.scale.set(r, r, r);
    v.d.updateMatrix();
    v.rings.setMatrixAt(n, v.d.matrix);
    v.rings.setColorAt(n++, v.c.set(color));
  }
  for (const [k, m] of f.marks.entries()) {
    ring(m, m.r, released ? "#ffdf69" : "#fd622f");
    if (!released) ring(m, m.r * (0.07 + 0.93 * u), gold, 0.01);
    const thrown = f.shape === "drop" || f.shape === "pair";
    if (thrown) {
      const p = {
        x: f.x + (m.x - f.x) * u,
        y: m.y + (f.y - f.baseY + 1.95) * (1 - u) + 2.25 * 4 * u * (1 - u),
        z: f.z + (m.z - f.z) * u,
        yaw: 5 * u,
      };
      const s = fade * 0.52;
      v.cube(p, 0, s * 0.66, 0, s, s, s, coat, u * 5, u * 5);
      for (const side of [-1, 1])
        v.cube(
          p,
          side * s * 0.56,
          s * 0.69,
          0,
          s * 0.25,
          s * 0.52,
          s * 0.43,
          accent,
          0.66,
          side * 0.44,
        );
    }
    // A visible wave passes down the line; it cannot move its locked footprint.
    if (f.shape === "line") {
      const h = released
        ? 0.85 * fade
        : Math.max(0, 1 - Math.abs(u * 6 - k)) * 0.39;
      v.cube(m, 0, 0.05 + h / 2, 0, 0.34, h + 0.06, 0.34, accent, 0, 0.78);
    }
    const count = f.marks.length > 2 ? 6 : 14;
    for (let j = 0; j < count; j++) {
      const a = (j * Math.PI * 2) / count,
        r = m.r * (released ? 0.94 : 0.98);
      const rise = released ? Math.sin(Math.PI * fade) : 0;
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      const col = released ? (j % 2 ? accent : cream) : gold;
      const h = 0.1 + 0.1 * u + rise * (f.i === 3 ? 0.89 : 0.5);
      v.cube(
        m,
        x,
        h / 2,
        z,
        0.12,
        h,
        0.12,
        col,
        0,
        released ? (j % 2 ? 0.22 : -0.22) : 0,
      );
      if (released && j % 2 === 0)
        v.cube(m, x, h + 0.08, z, 0.17, 0.17, 0.17, coat, a, 0.78);
    }
  }
  return n;
}
