// Original resonant pitches and filter bands. Steps, chips and digging share a surface.
export function surface(id) {
  id &= 255;
  if (id === 35) return [1280, 340, 510, 0.14];
  if (id === 45) return [3240, 124, 62, 0.12];
  if ([5, 6, 7, 21].includes(id)) return [2130, 91, 56, 0.105];
  if ([9, 10, 11, 12, 26, 27, 30, 32, 33, 55, 56].includes(id) || id >= 128)
    return [520, 290, 174, 0.084];
  if ([3, 4, 8, 15, 16, 17, 19, 20].includes(id) || (id >= 84 && id <= 88))
    return [1860, 450, 305, 0.069];
  return [760, 117, 68, 0.081];
}
export function contact(a, id, kind, t, v) {
  const [band, base, end, len] = surface(id);
  const dig = kind === "dig",
    chip = kind === "chip";
  a.noiseSound(
    t,
    len * (dig ? 1.75 : chip ? 0.58 : 1),
    band * v,
    dig ? 0.22 : chip ? 0.065 : 0.11,
  );
  a.tone(
    base * v,
    t,
    len,
    dig ? 0.07 : chip ? 0.026 : 0.04,
    dig ? "triangle" : "sine",
    "sfx",
    end,
  );
  if (id === 35 || id === 45 || id === 5)
    a.noiseSound(t + len * 0.46, len, band * 1.4, 0.074);
}
export function voices(a, g) {
  if (!a.playing || !a.ctx || a.muted) return;
  const t = a.ctx.currentTime;
  if (t < (a.nextCall || 0)) return;
  a.nextCall = t + 6.4;
  const p = g.player.p;
  const peers = g.animals.filter(
    (v) => !v.sleeping && Math.hypot(p.x - v.x, p.y - v.y, p.z - v.z) < 11,
  );
  if (!peers.length) return;
  const animal = peers[a.counter++ % peers.length];
  const [f, k] = {
    duck: [455, 0.08],
    sheep: [330, 0.21],
    pony: [584, 0.19],
    finch: [1478, 0.09],
  }[animal.kind] || [813, 0.12];
  for (let i = 0; i < 2; i++)
    a.tone(
      f * (1 - i * 0.09),
      t + i * k,
      k + 0.05,
      0.042,
      i === 0 ? "triangle" : "sine",
      "ambient",
      f * (i ? 0.83 : 1.21),
    );
}
