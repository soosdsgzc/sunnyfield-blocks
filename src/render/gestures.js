// Transient easing only affects the drawn rig, never the player's hit box.
export function motion(v, player, dt, bob, tool) {
  const m = (v.pose ??= { rise: 0, speed: 0 });
  const ease = 1 - Math.exp(-dt * 13);
  const airborne = !player.grounded && !player.swimming && !player.flying;
  m.rise +=
    ((airborne ? Math.max(-1, Math.min(1, player.v.y / 6)) : 0) - m.rise) *
    ease;
  m.speed +=
    (Math.min(1, Math.hypot(player.v.x, player.v.z) / 7) - m.speed) * ease;
  const pulse = (until, len) =>
    Math.sin(
      Math.PI * Math.max(0, Math.min(1, ((until || 0) - v.elapsed) / len)),
    );
  const yaw = player.yaw - (m.yaw ?? player.yaw),
    pitch = player.pitch - (m.pitch ?? player.pitch);
  m.yaw = player.yaw;
  m.pitch = player.pitch;
  m.pan = bob
    ? Math.min(
        0.075,
        Math.max(
          -0.075,
          ((m.pan || 0) + 0.24 * Math.sin(yaw)) * Math.exp(-dt * 12),
        ),
      )
    : 0;
  m.tilt = bob
    ? Math.min(
        0.05,
        Math.max(-0.05, ((m.tilt || 0) - 0.18 * pitch) * Math.exp(-dt * 12)),
      )
    : 0;
  m.snack = pulse(v.eatEnd, 0.64);
  m.pain = pulse(v.hurtEnd, 0.33);
  m.place = pulse(v.placeEnd, 0.28);
  m.sleep = pulse(v.sleepEnd, 1.06);
  const t = v.elapsed;
  m.dive = (m.dive || 0) + ((player.underwater ? 1 : 0) - (m.dive || 0)) * ease;
  m.swim =
    (m.swim || 0) +
    ((player.swimming ? 1 : 0) - (m.swim || 0)) * (1 - Math.exp(-dt * 8));
  const stroke = t * 4.6,
    pace = player.distance * 3.6;
  m.stroke = m.swim * (0.022 + 0.09 * m.speed) * Math.sin(stroke);
  m.roll = bob ? 0.12 * m.stroke + 0.003 * m.dive * Math.sin(t * 2) : 0;
  m.walkBob =
    bob && player.grounded ? -0.021 * m.speed * Math.cos(pace * 2) : 0;
  m.breathe = bob ? Math.sin(t * 2.35) * 0.006 * (1 - m.speed) : 0;
  m.sway = bob ? Math.sin(pace) * 0.028 * m.speed * (1 - m.swim) : 0;
  const strike = pulse(v.strikeEnd, 0.28);
  m.chop = tool === "axe" ? strike : 0;
  m.scoop = tool === "shovel" || tool === "hoe" ? strike : 0;
  m.tap = tool === "pick" ? strike : 0;
  m.sit = player.seated ? 1 : 0;
  m.chip =
    bob && v.storyGame?.mine?.progress > 0
      ? 0.012 * Math.sin(v.elapsed * 48)
      : 0;
  return m;
}
export function poseAvatar(r, m) {
  r.root.position.y -= m.sleep * 0.23;
  r.root.rotation.x += m.pain * 0.17 + m.sleep * 1.38 - m.dive * 0.09;
  r.root.rotation.z = m.pain * 0.07 + m.stroke * 1.38 - m.chop * 0.09;
  r.root.position.y += m.breathe + 0.22 * m.stroke;
  r.arms[1].rotation.z -= 0.65 * m.chop;
  r.arms[1].rotation.x += 0.28 * m.scoop - 0.23 * m.tap;
  for (let i = 0; i < 2; i++) {
    const arm = r.arms[i],
      leg = r.legs[i];
    leg.rotation.x += (i ? 1 : -1) * Math.abs(m.rise) * 0.38;
    arm.rotation.x +=
      m.rise * 0.47 + (i ? m.snack * 1.15 + m.place * 0.8 : 0) + m.sit * 0.21;
    arm.rotation.z += (i ? -1 : 1) * (Math.abs(m.rise) * 0.37 + m.dive * 0.16);
  }
}
export function handMotion(hand, m) {
  hand.position.x += m.pan + m.sway - m.chop * 0.19 - m.stroke * 0.54;
  hand.position.y += m.tilt + m.breathe + m.scoop * 0.12;
  hand.position.z -= m.tap * 0.09 + m.scoop * 0.14;
  hand.rotation.z -= m.chop * 0.54;
  hand.rotation.x += m.scoop * 0.28 - m.tap * 0.26;
  hand.position.x += m.chip - 0.3 * m.snack - 0.13 * m.place;
  hand.position.y +=
    0.24 * m.snack -
    0.09 * m.pain +
    0.05 * m.rise -
    0.05 * m.sit -
    0.18 * m.sleep;
  hand.position.z += -0.15 * m.place + 0.15 * m.snack + 0.05 * m.dive;
  hand.rotation.x +=
    m.snack * 0.82 + m.chip * 2 - m.pain * 0.25 - m.dive * 0.22;
  hand.rotation.z += 0.18 * m.rise - 0.18 * m.sleep;
}
