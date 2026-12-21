// The simulation and the HUD share the same clock and footprint.
export function inZone(f, p) {
  return (
    Math.abs(f.baseY - p.y) < 1.8 &&
    f.marks.some((m) => (m.x - p.x) ** 2 + (m.z - p.z) ** 2 < m.r * m.r)
  );
}
export const behindCore = (f, p) =>
  (p.x - f.x) * Math.sin(f.yaw) + (p.z - f.z) * Math.cos(f.yaw) > 0.1;
export function guardWindow(g) {
  return g.campaign.difficulty === "gentle" ? 0.55 : 0.32;
}
export function raiseShield(g, intent, move) {
  const guarding = !!(
    move &&
    !g.skyRide &&
    intent.block &&
    g.equipment.offhand &&
    (g.fight || (!intent.primary && !intent.primaryPressed))
  );
  if (guarding && !g.blocking) g.guardStart = g.elapsed;
  g.blocking = guarding;
}
export function feedback(g, f, kind, value = 0) {
  f.feedback = { kind, value, t: g.elapsed };
}
export function trialDamage(base, ratio, gentle) {
  // Avoid a sudden fourfold jump when crossing 60% of suggested power.
  const match =
    ratio < 0.3
      ? ratio / 3
      : ratio < 0.6
        ? 0.1 + ((ratio - 0.3) * 5) / 3
        : Math.min(1.4, ratio);
  return Math.max(1, Math.round(base * match * (gentle ? 1.1 : 1)));
}
export function opening(g, f, seconds) {
  f.state = "stun";
  f.left = f.openFor =
    seconds +
    (g.campaign.difficulty === "gentle" ? 0.65 : 0) +
    (f.perfect ? 0.55 : 0);
  f.marks = [];
  // Clicking during the protective pose must not consume the first opening.
  g.attackCooldown = 0;
}
