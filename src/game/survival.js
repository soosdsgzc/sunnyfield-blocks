export const SURVIVAL = {
  maxHealth: 20,
  maxHunger: 20,
  maxAir: 12,
  hungerRate: 20 / 1080,
  sprintMultiplier: 1.55,
  warning: 6,
  regenThreshold: 16,
};
export function freshVitals(saved = {}) {
  const value = (key, max) =>
    Number.isFinite(saved[key]) ? Math.max(0, Math.min(max, saved[key])) : max;
  return {
    health: value("health", 20),
    hunger: value("hunger", 20),
    air: value("air", 12),
    starve: 0,
    drown: 0,
    regen: 0,
    invulnerable: 0,
  };
}
export function stepVitals(
  v,
  dt,
  { running = false, underwater = false } = {},
) {
  const before = v.health;
  v.invulnerable = Math.max(0, v.invulnerable - dt);
  v.hunger = Math.max(
    0,
    v.hunger -
      SURVIVAL.hungerRate * (running ? SURVIVAL.sprintMultiplier : 1) * dt,
  );
  v.air = underwater ? Math.max(0, v.air - dt) : 12;
  if (v.hunger <= 0) {
    v.starve += dt;
    while (v.starve >= 4) {
      v.starve -= 4;
      if (v.health > 2) v.health = Math.max(2, v.health - 1);
    }
  } else v.starve = 0;
  if (underwater && v.air === 0) {
    v.drown += dt;
    while (v.drown >= 2) {
      v.drown -= 2;
      if (v.invulnerable === 0) v.health = Math.max(0, v.health - 2);
    }
  } else v.drown = 0;
  if (v.hunger >= 16 && v.health < 20 && v.air > 0) {
    v.regen += dt;
    while (v.regen >= 8) {
      v.regen -= 8;
      v.health = Math.min(20, v.health + 1);
      v.hunger = Math.max(0, v.hunger - 0.25);
    }
  } else v.regen = 0;
  return Math.max(0, before - v.health);
}
