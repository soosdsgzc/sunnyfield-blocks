// Shared by world generation, interaction and rendering. No external assets.
export const SKY = {
  x: 3,
  z: -28,
  y: 54,
  ground: { x: 6.5, z: 12.5 },
  landing: { x: 3.5, y: 55, z: -24.5 },
  return: { x: 6.5, y: 55, z: -24.5 },
  egg: { x: 3.5, y: 55, z: -29.5 },
  bells: [
    { x: -0.5, y: 55, z: -27.5 },
    { x: 7.5, y: 55, z: -27.5 },
    { x: 3.5, y: 55, z: -32.5 },
  ],
};
export function skyAt(lift = 0) {
  if (!lift) return SKY;
  const shift = (p) => ({ ...p, y: p.y + lift });
  return {
    ...SKY,
    y: SKY.y + lift,
    landing: shift(SKY.landing),
    return: shift(SKY.return),
    egg: shift(SKY.egg),
    bells: SKY.bells.map(shift),
  };
}
export function freshSecret(saved) {
  return {
    bells: Number.isInteger(saved?.bells) ? saved.bells & 7 : 0,
    claimed: saved?.claimed === true,
    visited: saved?.visited === true,
  };
}
export function skyBlocks() {
  const out = [];
  for (let x = -7; x <= 7; x++)
    for (let z = -6; z <= 6; z++) {
      if ((x / 7) ** 2 + (z / 6) ** 2 > 1.05) continue;
      out.push([SKY.x + x, SKY.y, SKY.z + z, 63]);
      if (Math.abs(x) < 5 && Math.abs(z) < 4)
        out.push([SKY.x + x, SKY.y - 1, SKY.z + z, 63]);
      if (Math.abs(x) < 2 && z >= 0 && z <= 4)
        out.push([
          SKY.x + x,
          SKY.y,
          SKY.z + z,
          [23, 24, 25][((z % 3) + 3) % 3],
        ]);
    }
  // A tiny lookout and a soft, solid cloud border around the garden.
  for (const x of [-4, 4])
    for (const z of [-4, 3]) {
      out.push([SKY.x + x, SKY.y + 1, SKY.z + z, 11]);
      out.push([SKY.x + x, SKY.y + 2, SKY.z + z, 34]);
    }
  for (const x of [-2, 2])
    for (let y = 1; y <= 2; y++)
      out.push([SKY.x + x, SKY.y + y, SKY.z - 3, 11]);
  for (let x = -2; x <= 2; x++)
    for (let z = -4; z <= -2; z++)
      out.push([
        SKY.x + x,
        SKY.y + 3,
        SKY.z + z,
        x === -2 || x === 2 ? 11 : 24,
      ]);
  return out;
}
const smooth = (t) => t * t * (3 - 2 * t);
export function ridePosition(ride, elapsed) {
  const t = Math.max(0, Math.min(1, elapsed / 7)),
    from = ride.from,
    to = ride.to;
  const crest = 69 + (ride.lift || 0);
  if (t < 0.4) {
    const s = smooth(t / 0.4);
    return { x: from.x, y: from.y + (crest - from.y) * s, z: from.z };
  }
  if (t < 0.75) {
    const s = smooth((t - 0.4) / 0.35);
    return {
      x: from.x + (to.x - from.x) * s,
      y: crest + Math.sin(s * Math.PI) * 1.5,
      z: from.z + (to.z - from.z) * s,
    };
  }
  const s = smooth((t - 0.75) / 0.25);
  return { x: to.x, y: crest + (to.y - crest) * s, z: to.z };
}
export function nearSky(p) {
  return Math.hypot(p.x - SKY.x, p.z - SKY.z) < 13;
}
