import { drawMarks } from "./trial-effects.js";
import { guardian, palette } from "./guardian-rig.js";
import { arena, markers } from "../game/challenges.js";
import { on, distance } from "../game/campaign.js";
export function renderChallenges(v, g, t) {
  if (!on(g)) return 0;
  const c = g.campaign;
  for (const p of c.camps)
    if (distance(g.player.p, p) < 40) {
      for (let s of [-1, 1])
        v.cube(p, s * 0.21, 0.11, 0, 0.23, 0.22, 0.78, "#895132");
      v.cube(p, 0, 0.35, 0, 0.42, 0.44, 0.42, "#ff8124");
      v.cube(
        p,
        0,
        0.61 + 0.06 * Math.sin(t * 7),
        0,
        0.23,
        0.32,
        0.23,
        "#fff27e",
      );
    }
  if (c.beacon && distance(g.player.p, c.beacon) < 52) {
    const p = c.beacon;
    for (let i = 0; i < 3; i++)
      v.cube(
        p,
        0,
        0.18 + i * 0.35,
        0,
        1 - i * 0.24,
        0.35,
        1 - i * 0.24,
        ["#176b78", "#4fe9d5", "#ffe488"][i],
      );
    v.cube(
      { ...p, yaw: t },
      0,
      1.52 + 0.1 * Math.sin(t * 2),
      0,
      0.58,
      0.58,
      0.58,
      "#fff1a0",
      0.78,
      0.78,
    );
  }
  for (const s of g.stars) {
    const u = (g.elapsed - s.t) / 1.45;
    for (let i = 0; i < (s.large ? 18 : 6); i++) {
      const a = i * 2.4,
        w = 0.23 * (1 - u),
        p = {
          x: s.x + Math.cos(a) * u * 2,
          y: s.y + u * (1 + (i % 4)),
          z: s.z + Math.sin(a) * u * 2,
          yaw: t + i,
        };
      for (const [x, y] of [
        [w, w * 0.27],
        [w * 0.27, w],
      ])
        v.cube(
          p,
          0,
          0,
          0,
          x,
          y,
          w * 0.32,
          i % 2 ? "#fff5a3" : "#ffbd36",
          0,
          u * 3,
        );
      if (s.large && u < 0.52)
        v.cube(p, 0, -u * u * 12, 0, w, w, w, "#92b1be", u * 6, a);
    }
  }
  trailFriends(v, g, t);
  return guardians(v, g, t);
}
function guardians(v, g, t) {
  let rings = 0;
  const f = g.fight;
  for (const e of markers(g)) {
    if (e.type !== "stele") continue;
    const col = palette[e.i][0];
    v.cube(e, 0, 0.16, 0, 1.24, 0.32, 1.03, "#4a6974");
    v.cube(e, 0, 0.98, 0, 0.91, 1.5, 0.59, "#607888");
    for (let k = 0; k < 3; k++)
      v.cube(e, 0, 0.64 + k * 0.23, 0, 0.54 - 0.1 * k, 0.07, 0.63, "#fff6ce");
    v.cube(e, 0, 1.68, 0, 1.13, 0.24, 0.86, col);
    v.cube(
      e,
      0,
      2.15 + 0.07 * Math.sin(t * 3),
      0,
      0.48,
      0.48,
      0.48,
      g.campaign.wins[e.i] ? "#8cf3aa" : "#ffcf49",
      0,
      0.785,
    );
  }
  const a = arena(g, 4);
  if (a && distance(g.player.p, a) < 32)
    for (let i = 0; i < 4; i++) {
      const p = {
          x: a.x + (i % 2 ? 3 : -3),
          z: a.z + (i > 1 ? 3 : -3),
          y: a.y,
        },
        lit = !g.campaign.wins[i];
      v.cube(p, 0, 0.72, 0, 0.7, 1.45, 0.7, "#6581a0");
      v.cube(
        p,
        0,
        1.86,
        0,
        0.64,
        0.64,
        0.64,
        lit ? palette[i][0] : "#425569",
        0.76,
        0.76,
      );
      if (lit) v.cube(p, 0, 3.5, 0, 0.09, 3, 0.09, "#ffeb84");
    }
  if (f) {
    guardian(v, f, t);
    rings = drawMarks(v, g, f);
  }
  if (g.rayStar) {
    const { from, to, t: start } = g.rayStar,
      u = (g.elapsed - start) * 6;
    if (u < 1)
      for (let j = 0; j < 4; j++) {
        const q = Math.max(0, u - j * 0.06);
        v.cube(
          from,
          (to.x - from.x) * q,
          (to.y - from.y) * q,
          (to.z - from.z) * q,
          0.1,
          0.1,
          0.1,
          j ? "#49eae3" : "#ffe571",
        );
      }
  }
  return rings;
}
function trailFriends(v, g, t) {
  const b = g.barrier;
  if (b) {
    const color = { 0: "#ffcc69", 1: "#41ae62", 2: "#73dafa", 4: "#b97aff" }[
      b.id
    ];
    for (let j = -5; j <= 5; j++) {
      const h =
        b.id === 1
          ? 2 + 0.4 * Math.sin(j)
          : b.id === 2
            ? 0.44
            : b.id === 4
              ? 0.21
              : 0.12 + 0.1 * Math.sin(t * 4 + j);
      v.cube(
        b,
        j * 0.61,
        h / 2,
        0,
        0.55,
        h,
        0.47,
        color,
        0,
        b.id === 1 ? Math.sin(j) * 0.2 : 0,
      );
      if (b.id === 2)
        for (let k = 1; k < 4; k++)
          v.cube(
            b,
            j * 0.61,
            0.23 + k * 0.25,
            k * 0.46,
            0.55,
            0.43,
            0.5,
            color,
          );
    }
    const p = { ...b, y: b.y + 1.1 + Math.sin(t * 4) * 0.1 };
    v.cube(p, 0, 0, -0.6, 1.5, 1.15, 0.95, color);
    v.face(p, 0, -1.1, 0.3);
    for (const s of [-1, 1]) {
      v.cube(
        p,
        s * 0.49,
        0.65,
        -0.52,
        0.28,
        0.38,
        0.38,
        "#ffdf8a",
        0,
        -s * 0.31,
      );
      v.cube(p, s * 0.94, 0.25 * b.age, -0.56, 0.38, 0.49, 0.49, color);
    }
  }
  const c = g.campaign;
  if (!c.wins[4]) return;
  const q = g.player.p,
    at = c.pet
      ? {
          x: q.x + 1.5 * Math.cos(g.player.yaw) + 1.5 * Math.sin(g.player.yaw),
          y: q.y + 1,
          z: q.z - 1.5 * Math.sin(g.player.yaw) + 1.5 * Math.cos(g.player.yaw),
        }
      : { ...g.home, y: g.home.y + 1 };
  if (!g.petPos || distance(g.petPos, at) > 9) g.petPos = at;
  const pet = g.petPos;
  for (const k of ["x", "y", "z"]) pet[k] += (at[k] - pet[k]) * 0.063;
  if (distance(pet, q) > 44) return;
  const p = {
    ...pet,
    y: pet.y + 0.14 * Math.sin(t * 3),
    yaw: Math.atan2(pet.x - q.x, pet.z - q.z),
  };
  v.cube(p, 0, 0, 0, 0.68, 0.56, 0.57, "#7599af");
  v.cube(p, 0, 0, -0.26, 0.54, 0.36, 0.08, "#f9efce");
  v.face(p, 0.05, -0.32, 0.135);
  v.cube(p, 0, 0.34, 0, 0.75, 0.15, 0.61, "#ffca43");
  v.cube(p, 0, 0.52, 0, 0.22, 0.22, 0.22, "#fff49d", 0, 0.78);
  for (const s of [-1, 1])
    v.cube(p, s * 0.43, 0.09 * Math.sin(t * 6), 0, 0.16, 0.25, 0.28, "#89bdd0");
}
