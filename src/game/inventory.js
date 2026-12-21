import { ITEMS } from "../data/items.js";
import { RECIPES } from "../data/recipes.js";
export function stack(id, n = 1) {
  return { id, n, dur: ITEMS[id]?.durability || 0 };
}
export function countItems(slots, id) {
  return slots.reduce((n, s) => n + (s?.id === id ? s.n : 0), 0);
}
export function addItems(slots, id, n = 1, dur) {
  const def = ITEMS[id];
  if (!def) return n;
  const max = def.stack || 64;
  for (const s of slots)
    if (s?.id === id && max > 1 && s.n < max) {
      const k = Math.min(n, max - s.n);
      s.n += k;
      n -= k;
      if (!n) return 0;
    }
  for (let i = 0; i < slots.length; i++)
    if (!slots[i]) {
      const k = Math.min(n, max);
      slots[i] = stack(id, k);
      if (dur != null) slots[i].dur = dur;
      n -= k;
      if (!n) return 0;
    }
  return n;
}
export function removeItems(slots, id, n) {
  if (countItems(slots, id) < n) return false;
  for (let i = 0; i < slots.length && n; i++) {
    const s = slots[i];
    if (s?.id !== id) continue;
    const k = Math.min(n, s.n);
    s.n -= k;
    n -= k;
    if (!s.n) slots[i] = null;
  }
  return true;
}
export function countIngredient(slots, id) {
  return id === 11
    ? countItems(slots, 11) + countItems(slots, 12)
    : countItems(slots, id);
}
function removeIngredient(slots, id, n) {
  if (id !== 11) return removeItems(slots, id, n);
  const honey = Math.min(n, countItems(slots, 11));
  removeItems(slots, 11, honey);
  return removeItems(slots, 12, n - honey);
}
export function canCraft(slots, r, bench = false) {
  return (
    (r.station !== "bench" || bench) &&
    Object.entries(r.need).every(([id, n]) => countIngredient(slots, +id) >= n)
  );
}
export function craft(slots, r, bench = false) {
  if (!canCraft(slots, r, bench)) return false;
  const next = slots.map((s) => (s ? { ...s } : null));
  Object.entries(r.need).forEach(([id, n]) => removeIngredient(next, +id, n));
  if (addItems(next, r.out, r.count)) return false;
  slots.splice(0, slots.length, ...next);
  return true;
}
function trim(grid) {
  let rows = grid.map((r) => r.slice());
  while (rows.length && rows[0].every((x) => !x)) rows.shift();
  while (rows.length && rows.at(-1).every((x) => !x)) rows.pop();
  if (!rows.length) return [];
  let lo = rows[0].length,
    hi = -1;
  rows.forEach((r) =>
    r.forEach((x, i) => {
      if (x) {
        lo = Math.min(lo, i);
        hi = Math.max(hi, i);
      }
    }),
  );
  return rows.map((r) => r.slice(lo, hi + 1));
}
export function matchRecipe(slots, width) {
  const g = trim(
    Array.from({ length: width }, (_, y) =>
      Array.from({ length: width }, (_, x) => slots[y * width + x]?.id || 0),
    ),
  );
  return RECIPES.find(
    (r) =>
      (width === 3 || r.station === "hand") &&
      JSON.stringify(
        trim(r.pattern).map((row) => row.map((id) => (id === 12 ? 11 : id))),
      ) ===
        JSON.stringify(g.map((row) => row.map((id) => (id === 12 ? 11 : id)))),
  );
}
export function inventory() {
  return Array(36).fill(null);
}

export function sortChest(slots) {
  const sorted = Array(slots.length).fill(null);
  const group = (s) =>
    ITEMS[s.id]?.durability ? 2 : ITEMS[s.id]?.solid != null ? 0 : 1;
  for (const s of slots
    .filter(Boolean)
    .sort((a, b) => group(a) - group(b) || a.id - b.id || b.dur - a.dur)) {
    if (addItems(sorted, s.id, s.n, s.dur)) return false;
  }
  slots.splice(0, slots.length, ...sorted);
  return true;
}
