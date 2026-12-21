import { QUESTS } from "../data/tasks.js";
export * from "../data/tasks.js";
export * from "../data/appearance.js";
export * from "./survival.js";
export function freshJourney(saved) {
  const progress = {};
  for (const q of QUESTS) {
    const s = saved?.[q.id];
    progress[q.id] = {
      count: Math.max(
        0,
        Math.min(q.need, Number.isFinite(s?.count) ? Math.floor(s.count) : 0),
      ),
      claimed: s?.claimed === true,
      prize:
        Number.isInteger(s?.prize) && s.prize >= 0 && s.prize < 4
          ? s.prize
          : -1,
    };
    if (progress[q.id].claimed) progress[q.id].count = q.need;
  }
  return progress;
}
export function questStatus(progress, index) {
  const q = QUESTS[index],
    p = progress[q.id];
  return p.claimed
    ? "claimed"
    : !q.free && index > 0 && !progress[QUESTS[index - 1].id].claimed
      ? "locked"
      : p.count >= q.need
        ? "complete"
        : "active";
}
export function advanceJourney(progress, event, id = 0, n = 1) {
  const completed = [];
  for (let i = 0; i < QUESTS.length; i++) {
    const q = QUESTS[i],
      p = progress[q.id];
    if (
      p.claimed ||
      q.event !== event ||
      (q.items.length && !q.items.includes(id))
    )
      continue;
    const was = p.count;
    p.count = Math.min(q.need, p.count + n);
    if (
      was < q.need &&
      p.count >= q.need &&
      questStatus(progress, i) === "complete"
    )
      completed.push(q);
  }
  return completed;
}
