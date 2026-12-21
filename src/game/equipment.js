import { ITEMS } from "../data/index.js";
export const EQUIPMENT_SLOTS = [
  ["head", "头部"],
  ["body", "上身"],
  ["feet", "靴子"],
  ["offhand", "盾牌"],
  ["cape", "披风"],
];
export function freshEquipment(saved) {
  return Object.fromEntries(
    EQUIPMENT_SLOTS.map(([key]) => {
      const s = saved?.[key],
        it = ITEMS[s?.id];
      return [
        key,
        it?.equipSlot === key &&
        s.n === 1 &&
        Number.isFinite(s.dur) &&
        s.dur > 0
          ? { id: s.id, n: 1, dur: Math.min(it.durability, s.dur) }
          : null,
      ];
    }),
  );
}
export function equipmentStats(equipment) {
  let defense = 0,
    fallReduction = 0;
  for (const [key] of EQUIPMENT_SLOTS) {
    const s = equipment?.[key],
      item = ITEMS[s?.id];
    if (s?.dur > 0 && item?.equipSlot === key) {
      defense += item.defense || 0;
      fallReduction = Math.max(fallReduction, item.fallReduction || 0);
    }
  }
  return { defense, fallReduction, mitigation: defense / (8 + defense) };
}
export function incomingDamage(base, defense, blocked = false) {
  return Math.max(
    0.5,
    Math.round(
      ((base * 8) / (8 + Math.max(0, defense))) * (blocked ? 0.25 : 1) * 10,
    ) / 10,
  );
}
export function inFront(player, target) {
  const dx = target.x - player.p.x,
    dz = target.z - player.p.z,
    length = Math.hypot(dx, dz) || 1;
  return (
    (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / length >= 0.25
  );
}
export const weaponDamage = (item) =>
  item?.damage || (item?.tool === "axe" ? 3 : 2);
